import {
  requestExpiresAt,
  type BookingsOverview,
  type CallRequest,
  type DeclineInput,
  type UpcomingCall,
} from "@creatorapp/shared";
import { AppError } from "../../lib/AppError.js";
import { findAvailability } from "../availability/availability.repository.js";
import { eventsService } from "../events/index.js";
import {
  addDemoBookingsOnce,
  cancelUpcomingBookings,
  changeStatus,
  confirmNewTime,
  findBooking,
  findOpenBookings,
  resetDemoBookings,
  type Booking,
  type BookingStatus,
} from "./bookings.repository.js";
import { DEMO_STATS, buildDemoBookings } from "./demoBookings.js";

const MINUTE_MS = 60 * 1000;

// A request the creator already answered (declined, then undone) doesn't expire.
function isExpired(booking: Booking, now: Date) {
  if (booking.statusChangedAt) return false;
  return requestExpiresAt(booking.requestedAt, booking.startsAt) <= now;
}

function hasEnded(booking: Booking, now: Date) {
  return booking.startsAt.getTime() + booking.durationMin * MINUTE_MS <= now.getTime();
}

function toUpcomingCall(booking: Booking): UpcomingCall {
  return {
    id: booking.id,
    booker: booking.booker,
    person: {
      name: booking.personName,
      handle: booking.personHandle,
      avatarUrl: booking.personAvatarUrl,
    },
    mode: booking.mode,
    durationMin: booking.durationMin,
    price: booking.price,
    startsAt: booking.startsAt.toISOString(),
    priority: booking.priority,
    newTimeToConfirm: booking.newTimeToConfirm,
  };
}

function toCallRequest(booking: Booking): CallRequest {
  return {
    ...toUpcomingCall(booking),
    history: booking.history,
    fanSince: booking.fanSince,
    requestedAt: booking.requestedAt.toISOString(),
    message: booking.message,
    fullMessage: booking.fullMessage,
    otherRequestsForSlot: booking.otherRequestsForSlot,
  };
}

// Everything the bookings page shows.
export async function getOverview(userId: string): Promise<BookingsOverview> {
  const now = new Date();
  await addDemoBookingsOnce(userId, now, buildDemoBookings(now));

  await eventsService.arrange(userId, now); // a call may have to move because of a clash

  const bookings = await findOpenBookings(userId);
  const availability = await findAvailability(userId);

  const requests = bookings.filter((booking) => booking.status === "pending" && !isExpired(booking, now));
  const upcoming = bookings.filter((booking) => booking.status === "accepted" && !hasEnded(booking, now));

  return {
    isSetUp: availability !== null,
    requests: requests.map(toCallRequest),
    upcoming: upcoming.map(toUpcomingCall),
    stats: DEMO_STATS,
  };
}

export async function acceptRequest(userId: string, id: string) {
  await moveBooking(userId, id, "pending", "accepted");
}

export async function declineRequest(userId: string, id: string, answer: DeclineInput) {
  await moveBooking(userId, id, "pending", "declined", answer);
}

export async function undoDecline(userId: string, id: string) {
  await moveBooking(userId, id, "declined", "pending");
}

// The creator pressed "Mark as confirmed" on a call that the app moved.
export async function confirmTime(userId: string, id: string) {
  const isFound = await confirmNewTime(userId, id);
  if (!isFound) throw new AppError(404, "NOT_FOUND");
}

export async function cancelCall(userId: string, id: string) {
  await moveBooking(userId, id, "accepted", "cancelled");
}

export async function cancelUpcoming(userId: string) {
  await cancelUpcomingBookings(userId, new Date());
}

export async function resetDemo(userId: string) {
  const now = new Date();
  await resetDemoBookings(userId, now, buildDemoBookings(now));
}

// Moves a booking to a new status, but only if it still has the status we expect.
async function moveBooking(userId: string, id: string, from: BookingStatus, to: BookingStatus, answer?: DeclineInput) {
  const now = new Date();
  const booking = await findBooking(userId, id);
  if (!booking) throw new AppError(404, "NOT_FOUND");

  const isTooLate = from === "pending" ? isExpired(booking, now) : from === "accepted" && hasEnded(booking, now);
  if (booking.status !== from || isTooLate) throw new AppError(409, "BOOKING_STATUS_CONFLICT");

  // The status can change between the check above and this update, so the update checks it again.
  const isChanged = await changeStatus(userId, id, from, to, now, answer);
  if (!isChanged) throw new AppError(409, "BOOKING_STATUS_CONFLICT");
}
