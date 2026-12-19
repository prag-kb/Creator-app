import moment, { type Moment } from "moment";
import {
  requestExpiresAt,
  type CallMode,
  type CallRequest,
  type TimeOfDay,
  type TimeRange,
  type UpcomingCall,
} from "@purplemerit/shared";

export const JOIN_WINDOW_MIN = 10;

export type CallPhase = "scheduled" | "joinable" | "live" | "ended";

export function callEnd(call: Pick<UpcomingCall, "startsAt" | "durationMin">): Moment {
  return moment(call.startsAt).add(call.durationMin, "minutes");
}

export function callPhase(call: Pick<UpcomingCall, "startsAt" | "durationMin">, now: Moment): CallPhase {
  const start = moment(call.startsAt);
  if (now.isSameOrAfter(callEnd(call))) return "ended";
  if (now.isSameOrAfter(start)) return "live";
  if (now.isSameOrAfter(start.clone().subtract(JOIN_WINDOW_MIN, "minutes"))) return "joinable";
  return "scheduled";
}

export function formatDuration(totalMinutes: number): string {
  const minutes = Math.max(0, Math.ceil(totalMinutes));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function timeUntil(iso: string, now: Moment): string {
  return formatDuration(moment(iso).diff(now, "minutes", true));
}

export function timeSince(iso: string, now: Moment): string {
  return formatDuration(now.diff(moment(iso), "minutes", true));
}

export function respondBy(request: Pick<CallRequest, "requestedAt" | "startsAt">): Moment {
  return moment(requestExpiresAt(request.requestedAt, request.startsAt));
}

export function respondIn(request: Pick<CallRequest, "requestedAt" | "startsAt">, now: Moment): string {
  const minutes = respondBy(request).diff(now, "minutes");
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h` : `${Math.max(0, minutes)}m`;
}

export function formatTime(value: Moment | string): string {
  return moment(value).format("h:mm A");
}

export function formatTimeRange(start: Moment | string, end: Moment | string): string {
  const from = moment(start);
  const to = moment(end);
  const sameMeridiem = from.format("A") === to.format("A");
  return `${from.format(sameMeridiem ? "h:mm" : "h:mm A")} – ${to.format("h:mm A")}`;
}

export function formatSlot(call: Pick<UpcomingCall, "startsAt" | "durationMin">): string {
  const start = moment(call.startsAt);
  return `${start.format("ddd, MMM D")} · ${formatTimeRange(start, callEnd(call))}`;
}

export function dayBadge(iso: string, now: Moment): { day: string; date: string } {
  const start = moment(iso);
  return {
    day: start.isSame(now, "day") ? "TODAY" : start.format("ddd").toUpperCase(),
    date: start.format("D"),
  };
}

export function relativeDay(iso: string, now: Moment): string {
  const start = moment(iso);
  if (start.isSame(now, "day")) return "Today";
  if (start.isSame(now.clone().add(1, "day"), "day")) return "Tomorrow";
  return start.format("ddd");
}

export function modeLabel(mode: CallMode): string {
  return mode === "video" ? "Video" : "Voice";
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function greeting(now: Moment): string {
  const hour = now.hour();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatTimeOfDay(value: TimeOfDay): string {
  return moment(value, "HH:mm").format("h:mm A");
}

export function formatHoursRange(range: TimeRange): string {
  return formatTimeRange(moment(range.start, "HH:mm"), moment(range.end, "HH:mm"));
}
