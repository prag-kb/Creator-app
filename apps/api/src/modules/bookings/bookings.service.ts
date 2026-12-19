import { requestExpiresAt, type BookingsOverview, type CallRequest, type DeclineInput, type UpcomingCall } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import type { AvailabilityRepository } from "../availability/availability.repository.js";
import type { BookingRow, BookingStatus, BookingsRepository } from "./bookings.repository.js";
import { DEMO_AI_BRANDS, DEMO_STATS, buildDemoBookings } from "./demoBookings.js";

export type BookingsService = {
  overview(userId: string): Promise<BookingsOverview>;
  accept(userId: string, id: string): Promise<BookingsOverview>;
  decline(userId: string, id: string, input: DeclineInput): Promise<BookingsOverview>;
  undoDecline(userId: string, id: string): Promise<BookingsOverview>;
  cancelUpcoming(userId: string): Promise<BookingsOverview>;
};

const MINUTE_MS = 60 * 1000;

/**
 * Figma's expiry rule for unanswered requests. A request brought back by Undo (it has a status change)
 * is exempt: Undo puts it back exactly as it was before Decline, even if its deadline passed meanwhile.
 */
function isExpired(row: BookingRow, now: Date): boolean {
  if (row.statusChangedAt !== null) return false;
  return requestExpiresAt(row.requestedAt, row.startsAt).getTime() <= now.getTime();
}

function hasEnded(row: BookingRow, now: Date): boolean {
  return row.startsAt.getTime() + row.durationMin * MINUTE_MS <= now.getTime();
}

function person(row: BookingRow) {
  return { name: row.personName, handle: row.personHandle, avatarUrl: row.personAvatarUrl };
}

function toRequest(row: BookingRow): CallRequest {
  return {
    id: row.id,
    booker: row.booker,
    person: person(row),
    history: row.history,
    fanSince: row.fanSince,
    mode: row.mode,
    durationMin: row.durationMin,
    price: row.price,
    startsAt: row.startsAt.toISOString(),
    requestedAt: row.requestedAt.toISOString(),
    message: row.message,
    fullMessage: row.fullMessage,
    otherRequestsForSlot: row.otherRequestsForSlot,
  };
}

function toUpcoming(row: BookingRow): UpcomingCall {
  return {
    id: row.id,
    booker: row.booker,
    person: person(row),
    mode: row.mode,
    durationMin: row.durationMin,
    price: row.price,
    startsAt: row.startsAt.toISOString(),
  };
}

/**
 * Bookings rules. Allowed status moves:
 *   pending → accepted (Accept), pending → declined (Decline), declined → pending (Undo),
 *   accepted → cancelled (Cancel all). Anything else is 409 BOOKING_STATUS_CONFLICT.
 */
export function createBookingsService(deps: {
  bookings: BookingsRepository;
  availability: Pick<AvailabilityRepository, "exists">;
  now: () => Date;
  log?: (message: string) => void;
}): BookingsService {
  const log = deps.log ?? ((message: string) => console.log(message));

  async function overview(userId: string): Promise<BookingsOverview> {
    const now = deps.now();
    await deps.bookings.seedIfStale(userId, now, buildDemoBookings(now));
    const [rows, isSetUp] = await Promise.all([deps.bookings.listOpen(userId), deps.availability.exists(userId)]);
    return {
      isSetUp,
      requests: rows.filter((row) => row.status === "pending" && !isExpired(row, now)).map(toRequest),
      upcoming: rows.filter((row) => row.status === "accepted" && !hasEnded(row, now)).map(toUpcoming),
      stats: DEMO_STATS,
      aiAgentBrands: DEMO_AI_BRANDS,
    };
  }

  /** Checks the move is allowed from the booking's current status, then makes it. */
  async function move(
    userId: string,
    id: string,
    from: BookingStatus,
    to: BookingStatus,
    decline: DeclineInput | null = null,
  ): Promise<void> {
    const now = deps.now();
    const row = await deps.bookings.find(userId, id);
    if (!row) throw new AppError(404, "NOT_FOUND");
    if (row.status !== from) throw new AppError(409, "BOOKING_STATUS_CONFLICT");
    // An unanswered request can't be accepted or declined once it has expired.
    if (from === "pending" && isExpired(row, now)) throw new AppError(409, "BOOKING_STATUS_CONFLICT");
    const moved = await deps.bookings.move(userId, id, from, to, decline, now);
    if (!moved) throw new AppError(409, "BOOKING_STATUS_CONFLICT");
  }

  return {
    overview,

    async accept(userId, id) {
      await move(userId, id, "pending", "accepted");
      return overview(userId);
    },

    async decline(userId, id, input) {
      await move(userId, id, "pending", "declined", input);
      // Nothing is sent to the fan (no fan side in Figma); the note is stored and logged.
      log(`decline ${id}: ${input.reason} | sendBookingLink=${input.sendBookingLink} | ${input.message}`);
      return overview(userId);
    },

    async undoDecline(userId, id) {
      await move(userId, id, "declined", "pending");
      return overview(userId);
    },

    async cancelUpcoming(userId) {
      await deps.bookings.cancelUpcoming(userId, deps.now());
      return overview(userId);
    },
  };
}
