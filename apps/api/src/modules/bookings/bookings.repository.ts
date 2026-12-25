import type { Booker, CallMode, DeclineInput } from "@creatorapp/shared";
import { query, withTransaction } from "../../db/pool.js";

export type BookingStatus = "pending" | "accepted" | "declined" | "cancelled";

export type NewBooking = {
  booker: "fan" | "brand";
  personName: string;
  personHandle: string;
  personAvatarUrl: string | null;
  history: string;
  fanSince: string;
  mode: CallMode;
  durationMin: number;
  price: number;
  startsAt: Date;
  requestedAt: Date;
  message: string;
  fullMessage: string;
  otherRequestsForSlot: number;
  status: BookingStatus;
};

export type Booking = NewBooking & { id: string; statusChangedAt: Date | null };

const BOOKING_COLUMNS = `
  id, booker,
  person_name AS "personName",
  person_handle AS "personHandle",
  person_avatar_url AS "personAvatarUrl",
  history,
  fan_since AS "fanSince",
  mode,
  duration_min AS "durationMin",
  price,
  starts_at AS "startsAt",
  requested_at AS "requestedAt",
  message,
  full_message AS "fullMessage",
  other_requests_for_slot AS "otherRequestsForSlot",
  status,
  status_changed_at AS "statusChangedAt"`;

// Requests waiting for an answer, and accepted calls. The earliest is first.
export async function findOpenBookings(creatorId: string) {
  return query<Booking>(
    `SELECT ${BOOKING_COLUMNS} FROM bookings
      WHERE creator_id = $1 AND status IN ('pending', 'accepted')
      ORDER BY starts_at`,
    [creatorId],
  );
}

export async function findBooking(creatorId: string, id: string) {
  const [booking] = await query<Booking>(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE creator_id = $1 AND id = $2`, [
    creatorId,
    id,
  ]);
  return booking ?? null;
}

// Returns false when the booking no longer has the "from" status.
export async function changeStatus(
  creatorId: string,
  id: string,
  from: BookingStatus,
  to: BookingStatus,
  now: Date,
  answer?: DeclineInput,
) {
  const rows = await query(
    `UPDATE bookings
        SET status = $4, status_changed_at = $5,
            decline_reason = $6, decline_message = $7, send_booking_link = $8
      WHERE creator_id = $1 AND id = $2 AND status = $3
      RETURNING id`,
    [creatorId, id, from, to, now, answer?.reason, answer?.message, answer?.sendBookingLink],
  );
  return rows.length > 0;
}

export async function cancelUpcomingBookings(creatorId: string, now: Date) {
  await query(
    `UPDATE bookings SET status = 'cancelled', status_changed_at = $2
      WHERE creator_id = $1 AND status = 'accepted'
        AND starts_at + duration_min * interval '1 minute' > $2`,
    [creatorId, now],
  );
}

// Replaces the demo bookings when they are more than 2 hours old.
export async function refreshDemoBookings(creatorId: string, now: Date, demoBookings: NewBooking[]) {
  await withTransaction(async (client) => {
    // Only one request can win this update, so two page loads at once don't add the demo twice.
    const isOld = await query(
      `UPDATE users SET bookings_seeded_at = $2
        WHERE id = $1 AND (bookings_seeded_at IS NULL OR bookings_seeded_at < $2::timestamptz - interval '2 hours')
        RETURNING id`,
      [creatorId, now],
      client,
    );
    if (isOld.length === 0) return;

    await query("DELETE FROM bookings WHERE creator_id = $1", [creatorId], client);
    for (const b of demoBookings) {
      await query(
        `INSERT INTO bookings (creator_id, booker, person_name, person_handle, person_avatar_url, history, fan_since,
                               mode, duration_min, price, starts_at, requested_at, message, full_message,
                               other_requests_for_slot, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          creatorId, b.booker, b.personName, b.personHandle, b.personAvatarUrl, b.history, b.fanSince,
          b.mode, b.durationMin, b.price, b.startsAt, b.requestedAt, b.message, b.fullMessage,
          b.otherRequestsForSlot, b.status,
        ],
        client,
      );
    }
  });
}
