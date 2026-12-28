import type { Weekday } from "@creatorapp/shared";

// The model works with plain India dates and times. The app stores exact moments. These convert between them.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
export type WeekdayName = (typeof WEEKDAYS)[number];

export function toMoment(date: string, time: string) {
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

export function toIndiaDate(moment: string | Date) {
  return new Date(new Date(moment).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function toIndiaTime(moment: string | Date) {
  return new Date(new Date(moment).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
}

export function weekdayOf(date: string) {
  return new Date(date).getUTCDay() as Weekday;
}

// Every date from the first to the last, both included.
export function datesBetween(from: string, to: string) {
  const dates: string[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += DAY_MS) dates.push(new Date(at).toISOString().slice(0, 10));
  return dates;
}

// Such as "friday 2027-01-08, 15:00 to 17:00". The weekday is there because models often get it wrong.
export function describeTime({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const date = toIndiaDate(startsAt);
  return `${WEEKDAYS[weekdayOf(date)]} ${date}, ${toIndiaTime(startsAt)} to ${toIndiaTime(endsAt)}`;
}
