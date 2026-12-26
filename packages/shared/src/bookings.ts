import { z } from "zod";

/**
 * Bookings (1:1 calls): shapes shared by the web app and the API. Dates are ISO strings in responses.
 */

export type CallMode = "video" | "voice";

/** Who booked: Figma designs only the Fans side; Brands is shown but inactive. */
export type Booker = "fan" | "brand";

/** When two things clash, the higher priority keeps its time. */
export type Priority = "low" | "normal" | "high";

export type CallPerson = {
  name: string;
  /** "@priya.wellness" */
  handle: string;
  /** Avatar image; null shows the initial (Figma's "P" circle). */
  avatarUrl: string | null;
};

/** A request in "Needs your response" (C1 / C23 / C36). */
export type CallRequest = {
  id: string;
  booker: Booker;
  person: CallPerson;
  /** "First-time booking" / "Booked 2 calls before". */
  history: string;
  /** "Fan since Aug 2026" (C23 panel). */
  fanSince: string;
  mode: CallMode;
  durationMin: number;
  /** Rupees, paid up front and held until accepted. */
  price: number;
  startsAt: string;
  priority: Priority;
  newTimeToConfirm: boolean;
  requestedAt: string;
  /** Short quote on the card; the panel shows `fullMessage`. */
  message: string;
  fullMessage: string;
  /** Other pending requests for the same slot ("1 other request for this time"). */
  otherRequestsForSlot: number;
};

/** A booked call in "Upcoming" (C1, C48, C50, C49). */
export type UpcomingCall = {
  id: string;
  booker: Booker;
  person: CallPerson;
  mode: CallMode;
  durationMin: number;
  price: number;
  startsAt: string;
  priority: Priority;
  /** True after the app moved the call: the other person still has to agree. */
  newTimeToConfirm: boolean;
};

export type DeclineReason = "not-available" | "not-offered" | "fully-booked" | "other";

export type DeclineInput = {
  reason: DeclineReason;
  /** Optional, up to 300 characters (C36). */
  message: string;
  sendBookingLink: boolean;
};

/** Header numbers (C1 stats cards and the C23 / C32 summary cards), in our demo data. */
export type BookingStats = {
  totalAudioCalls: number;
  totalBookings: number;
  totalVideoCalls: number;
  totalLiveStreams: number;
  /** "+12 from last week" for each card, same order. */
  weeklyChange: { audio: number; bookings: number; video: number; live: number };
  earnedThisMonth: number;
  /** "+18% vs <last month>". */
  earnedChangePct: number;
};

export type BookingsOverview = {
  /** False until the creator saves availability the first time: /bookings shows C0 instead of C1. */
  isSetUp: boolean;
  requests: CallRequest[];
  upcoming: UpcomingCall[];
  stats: BookingStats;
};

/** C36 message box: Figma's "0 / 300" counter. */
export const DECLINE_MESSAGE_MAX = 300;

/** C36 — Decline · Fan: a reason, an optional note, and whether to send the booking link. */
export const declineFormSchema = z.object({
  reason: z.enum(["not-available", "not-offered", "fully-booked", "other"]),
  message: z.string().trim().max(DECLINE_MESSAGE_MAX),
  sendBookingLink: z.boolean(),
});

/** `:id` in /api/bookings/:id/… */
export const bookingIdParamsSchema = z.object({ id: z.uuid() });

/** Figma (C5 note): "unanswered requests expire after 48h or 2h before the call". */
const REQUEST_TTL_HOURS = 48;
const REQUEST_CUTOFF_HOURS = 2;

const HOUR_MS = 60 * 60 * 1000;

/** When an unanswered request expires: 48h after it was made, or 2h before the call, whichever is first. */
export function requestExpiresAt(requestedAt: string | Date, startsAt: string | Date): Date {
  const ttl = new Date(requestedAt).getTime() + REQUEST_TTL_HOURS * HOUR_MS;
  const cutoff = new Date(startsAt).getTime() - REQUEST_CUTOFF_HOURS * HOUR_MS;
  return new Date(Math.min(ttl, cutoff));
}
