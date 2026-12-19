/**
 * Asia/Kolkata (IST) calendar helpers. IST is a fixed UTC+05:30 with no daylight saving, so a constant
 * offset is exact. The server runs in UTC on Vercel, so wall-clock times ("16:00") must never use
 * server-local time.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** `at` shifted so its UTC fields read as IST wall-clock fields. */
function toIstFields(at: Date): Date {
  return new Date(at.getTime() + IST_OFFSET_MS);
}

/** "YYYY-MM-DD" of `at` in IST, plus `addDays`. */
export function istDateString(at: Date, addDays = 0): string {
  return new Date(toIstFields(at).getTime() + addDays * DAY_MS).toISOString().slice(0, 10);
}

/** The instant that reads `time` ("HH:mm") in IST, `addDays` IST days after `at`'s IST day. */
export function istWallClock(at: Date, addDays: number, time: string): Date {
  const [hour, minute] = time.split(":").map(Number);
  const day = istDateString(at, addDays);
  const asUtc = Date.parse(`${day}T00:00:00.000Z`) + (hour! * 60 + minute!) * 60 * 1000;
  return new Date(asUtc - IST_OFFSET_MS);
}

/** "Aug 2026": the IST month `monthsAgo` months before `at`. */
export function istMonthLabel(at: Date, monthsAgo: number): string {
  const fields = toIstFields(at);
  const month = new Date(Date.UTC(fields.getUTCFullYear(), fields.getUTCMonth() - monthsAgo, 1));
  return month.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}
