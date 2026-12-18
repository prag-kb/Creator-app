import moment, { type Moment } from "moment";
import type { CallMode, CallRequest, TimeOfDay, TimeRange, UpcomingCall } from "@/types/bookings";

/**
 * Time maths and Figma's date / time wording for Bookings and Availability, all through moment.
 * Every function takes `now` so a component re-renders from one ticking clock (see useNow).
 */

/** The join button opens this many minutes before a call (Figma: "You can join 10 minutes before the call."). */
export const JOIN_WINDOW_MIN = 10;
/** Requests expire 48h after they were made, or 2h before the call, whichever is first. */
const REQUEST_TTL_HOURS = 48;
const REQUEST_CUTOFF_HOURS = 2;

export type CallPhase = "scheduled" | "joinable" | "live" | "ended";

export function callEnd(call: Pick<UpcomingCall, "startsAt" | "durationMin">): Moment {
  return moment(call.startsAt).add(call.durationMin, "minutes");
}

/** scheduled → joinable (10 min before) → live (from the start) → ended. */
export function callPhase(call: Pick<UpcomingCall, "startsAt" | "durationMin">, now: Moment): CallPhase {
  const start = moment(call.startsAt);
  if (now.isSameOrAfter(callEnd(call))) return "ended";
  if (now.isSameOrAfter(start)) return "live";
  if (now.isSameOrAfter(start.clone().subtract(JOIN_WINDOW_MIN, "minutes"))) return "joinable";
  return "scheduled";
}

/** "2h 15m", "8 min", "45m" style durations used across the screens. */
export function formatDuration(totalMinutes: number): string {
  const minutes = Math.max(0, Math.ceil(totalMinutes));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** "2h 15m" until the call starts (C1 "Starts in 2h 15m", Next call "in 2h 15m"). */
export function timeUntil(iso: string, now: Moment): string {
  return formatDuration(moment(iso).diff(now, "minutes", true));
}

/** "2 min" since the call started (C50 "Started 2 min ago"). */
export function timeSince(iso: string, now: Moment): string {
  return formatDuration(now.diff(moment(iso), "minutes", true));
}

/** When an unanswered request expires. */
export function respondBy(request: Pick<CallRequest, "requestedAt" | "startsAt">): Moment {
  const ttl = moment(request.requestedAt).add(REQUEST_TTL_HOURS, "hours");
  const cutoff = moment(request.startsAt).subtract(REQUEST_CUTOFF_HOURS, "hours");
  return moment.min(ttl, cutoff);
}

/** "22h" for "Respond in 22h" (minutes under an hour). */
export function respondIn(request: Pick<CallRequest, "requestedAt" | "startsAt">, now: Moment): string {
  const minutes = respondBy(request).diff(now, "minutes");
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h` : `${Math.max(0, minutes)}m`;
}

/** "4:00 PM" */
export function formatTime(value: Moment | string): string {
  return moment(value).format("h:mm A");
}

/** "4:00 – 4:30 PM", or "10:00 AM – 1:00 PM" when AM / PM differ (Figma's style). */
export function formatTimeRange(start: Moment | string, end: Moment | string): string {
  const from = moment(start);
  const to = moment(end);
  const sameMeridiem = from.format("A") === to.format("A");
  return `${from.format(sameMeridiem ? "h:mm" : "h:mm A")} – ${to.format("h:mm A")}`;
}

/** "Thu, Oct 8 · 4:00 – 4:30 PM" */
export function formatSlot(call: Pick<UpcomingCall, "startsAt" | "durationMin">): string {
  const start = moment(call.startsAt);
  return `${start.format("ddd, MMM D")} · ${formatTimeRange(start, callEnd(call))}`;
}

/** Upcoming list date badge: { day: "TODAY" | "WED", date: "7" }. */
export function dayBadge(iso: string, now: Moment): { day: string; date: string } {
  const start = moment(iso);
  return {
    day: start.isSame(now, "day") ? "TODAY" : start.format("ddd").toUpperCase(),
    date: start.format("D"),
  };
}

/** "Today" / "Tomorrow" / "Wed" for the Next call card ("Today · 4:00 PM · Video · 30 min"). */
export function relativeDay(iso: string, now: Moment): string {
  const start = moment(iso);
  if (start.isSame(now, "day")) return "Today";
  if (start.isSame(now.clone().add(1, "day"), "day")) return "Tomorrow";
  return start.format("ddd");
}

/** "Video" / "Voice" */
export function modeLabel(mode: CallMode): string {
  return mode === "video" ? "Video" : "Voice";
}

/** "₹1,500" */
export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/** "Good morning" / "Good afternoon" / "Good evening" (C51 page greeting). */
export function greeting(now: Moment): string {
  const hour = now.hour();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "HH:mm" → "10:00 AM" (Availability rows and time lists). */
export function formatTimeOfDay(value: TimeOfDay): string {
  return moment(value, "HH:mm").format("h:mm A");
}

/** A weekly-hours range as Figma writes it: "10:00 AM – 1:00 PM", "3:00 – 6:00 PM". */
export function formatHoursRange(range: TimeRange): string {
  return formatTimeRange(moment(range.start, "HH:mm"), moment(range.end, "HH:mm"));
}
