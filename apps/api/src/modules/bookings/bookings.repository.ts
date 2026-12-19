import type { Booker, CallMode, DeclineInput } from "@purplemerit/shared";
import { query, withTransaction } from "../../db/pool.js";

export type BookingStatus = "pending" | "accepted" | "declined" | "cancelled";

export type BookingRow = {
  id: string;
  booker: Booker;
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
  /** Last accept / decline / undo / cancel; null while a request has never been answered. */
  statusChangedAt: Date | null;
};

export type NewBooking = Omit<BookingRow, "id" | "status" | "statusChangedAt">;

/** Demo requests (stored as pending) and booked calls (stored as accepted). */
export type DemoBookings = { pending: NewBooking[]; accepted: NewBooking[] };

export type BookingsRepository = {
  /** Pending and accepted bookings, soonest first. */
  listOpen(creatorId: string): Promise<BookingRow[]>;
  /** One booking, only if it belongs to this creator. */
  find(creatorId: string, id: string): Promise<BookingRow | null>;
  /** Moves `from` → `to`; false when the booking isn't in `from` any more. Decline fields are cleared when `decline` is null. */
  move(
    creatorId: string,
    id: string,
    from: BookingStatus,
    to: BookingStatus,
    decline: DeclineInput | null,
    at: Date,
  ): Promise<boolean>;
  /** Every accepted call that hasn't ended becomes cancelled (C49). */
  cancelUpcoming(creatorId: string, now: Date): Promise<void>;
  /** Replaces the creator's bookings with `demo` when they were never seeded or were seeded over 2 hours ago. */
  seedIfStale(creatorId: string, now: Date, demo: DemoBookings): Promise<void>;
};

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

export const bookingsRepository: BookingsRepository = {
  listOpen(creatorId) {
    return query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings
        WHERE creator_id = $1 AND status IN ('pending', 'accepted')
        ORDER BY starts_at`,
      [creatorId],
    );
  },

  async find(creatorId, id) {
    const [row] = await query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE creator_id = $1 AND id = $2`,
      [creatorId, id],
    );
    return row ?? null;
  },

  async move(creatorId, id, from, to, decline, at) {
    const rows = await query(
      `UPDATE bookings
          SET status = $4, decline_reason = $5, decline_message = $6, send_booking_link = $7, status_changed_at = $8
        WHERE creator_id = $1 AND id = $2 AND status = $3
        RETURNING id`,
      [creatorId, id, from, to, decline?.reason ?? null, decline?.message ?? null, decline?.sendBookingLink ?? null, at],
    );
    return rows.length > 0;
  },

  async cancelUpcoming(creatorId, now) {
    await query(
      `UPDATE bookings SET status = 'cancelled', status_changed_at = $2
        WHERE creator_id = $1 AND status = 'accepted'
          AND starts_at + duration_min * interval '1 minute' > $2`,
      [creatorId, now],
    );
  },

  async seedIfStale(creatorId, now, demo) {
    await withTransaction(async (client) => {
      // Claims the refresh. A second request arriving at the same time waits on this row's lock, then
      // finds it fresh and does nothing, so the demo is never inserted twice.
      const claimed = await query(
        `UPDATE users SET bookings_seeded_at = $2
          WHERE id = $1 AND (bookings_seeded_at IS NULL OR bookings_seeded_at < $2::timestamptz - interval '2 hours')
          RETURNING id`,
        [creatorId, now],
        client,
      );
      if (claimed.length === 0) return;

      await query("DELETE FROM bookings WHERE creator_id = $1", [creatorId], client);
      const rows = [
        ...demo.pending.map((booking) => ({ ...booking, status: "pending" as const })),
        ...demo.accepted.map((booking) => ({ ...booking, status: "accepted" as const })),
      ];
      for (const b of rows) {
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
  },
};
