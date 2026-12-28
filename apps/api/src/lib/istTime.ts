const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// India is 5 hours 30 minutes ahead of UTC.
const IST_OFFSET_MS = (5 * 60 + 30) * MINUTE_MS;

// The date in India as "YYYY-MM-DD". addDays moves it forward.
export function istDateString(at: Date, addDays = 0) {
  const shifted = new Date(at.getTime() + IST_OFFSET_MS + addDays * DAY_MS);
  return shifted.toISOString().slice(0, 10);
}

// A time in India, such as "16:00", some days after a date.
export function istWallClock(at: Date, addDays: number, time: string) {
  return new Date(`${istDateString(at, addDays)}T${time}:00+05:30`);
}

// A month in India, such as "Aug 2026".
export function istMonthLabel(at: Date, monthsAgo: number) {
  const month = new Date(`${istDateString(at).slice(0, 7)}-01T00:00:00Z`);
  month.setUTCMonth(month.getUTCMonth() - monthsAgo);
  return month.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

// The time in India as "HH:MM".
export function istTimeString(at: Date) {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
}
