import type { Weekday } from "@creatorapp/shared";

// The model works with plain India dates and times. The app stores exact moments. These convert between them.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
export type WeekdayName = (typeof WEEKDAYS)[number];

export const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
] as const;
type MonthName = (typeof MONTHS)[number];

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

// The date for a word: "today", "tomorrow", "friday" (the first one after today) or "next friday" (a week later).
// Anything else comes back unchanged.
export function readDay(word: string, now: Date) {
  const inDays = (days: number) => toIndiaDate(new Date(now.getTime() + days * DAY_MS));
  if (word === "today") return inDays(0);
  if (word === "tomorrow") return inDays(1);

  const weekday = WEEKDAYS.indexOf(word.replace("next ", "") as WeekdayName);
  if (weekday === -1) return word;
  const daysAhead = (weekday - weekdayOf(inDays(0)) + 7) % 7 || 7;
  return inDays(word.startsWith("next ") ? daysAhead + 7 : daysAhead);
}

// The first and last date for words such as "friday", "next week", "this month" or "january", or for "2027-01-05 to 2027-01-09".
// Weeks run from Monday to Sunday, and a period that has started begins today.
export function readPeriod(words: string, now: Date) {
  if (words.includes(" to ")) {
    const [from, to] = words.split(" to ");
    return { from: from!, to: to! };
  }

  const today = readDay("today", now);
  const daysToSunday = (7 - weekdayOf(today)) % 7;
  if (words === "this week") return { from: today, to: addDays(today, daysToSunday) };
  if (words === "next week") return { from: addDays(today, daysToSunday + 1), to: addDays(today, daysToSunday + 7) };
  if (words === "this weekend") return { from: daysToSunday === 0 ? today : addDays(today, daysToSunday - 1), to: addDays(today, daysToSunday) };
  if (words === "next weekend") return { from: addDays(today, daysToSunday + 6), to: addDays(today, daysToSunday + 7) };

  const thisMonth = Number(today.slice(5, 7)) - 1;
  const month = words === "this month" ? thisMonth : words === "next month" ? thisMonth + 1 : MONTHS.indexOf(words as MonthName);
  if (month === -1) return { from: readDay(words, now), to: readDay(words, now) };

  // A month that is over means the one next year.
  const year = Number(today.slice(0, 4)) + (month < thisMonth ? 1 : 0);
  const firstDay = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
  return { from: firstDay < today ? today : firstDay, to: lastDay };
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

// Such as "friday 2027-01-08, 15:00 to 17:00". The weekday is there because models often get it wrong.
export function describeTime({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const date = toIndiaDate(startsAt);
  return `${WEEKDAYS[weekdayOf(date)]} ${date}, ${toIndiaTime(startsAt)} to ${toIndiaTime(endsAt)}`;
}
