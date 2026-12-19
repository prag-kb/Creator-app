import { z } from "zod";

/**
 * Availability (C5–C42): shapes, Figma's fixed values and the validation shared by the web app and the API.
 * Figma designs no error messages here, so failing values only keep the confirm button disabled.
 */

/** "HH:mm", 24-hour, in the creator's time zone. */
export type TimeOfDay = string;

export type TimeRange = { start: TimeOfDay; end: TimeOfDay };

/** 0 = Sunday … 6 = Saturday. An empty list means "Unavailable". */
export type WeeklyHours = Record<0 | 1 | 2 | 3 | 4 | 5 | 6, TimeRange[]>;

export type Weekday = keyof WeeklyHours;

export type UnavailableDays = {
  id: string;
  /** "YYYY-MM-DD", inclusive. */
  from: string;
  to: string;
  /** "Travelling" / "Goa shoot" (optional note for yourself). */
  note: string;
};

export type BookingRules = {
  breakMin: number;
  bookAheadDays: number;
  noticeHours: number;
};

export type Availability = {
  timeZone: string;
  weekly: WeeklyHours;
  unavailable: UnavailableDays[];
  rules: BookingRules;
};

/** The only zone Figma shows: "Asia/Kolkata (IST)" (the picker is inactive). */
export const TIME_ZONE = "Asia/Kolkata";

/** "Reset to recommended" (C5): Figma's values, 15 min break, 24 hours' notice, 30 days ahead. */
export const RECOMMENDED_RULES = { breakMin: 15, noticeHours: 24, bookAheadDays: 30 } as const;

/** The dropdown choices for each rule. Figma shows only the recommended value; the other options are ours. */
export const RULE_OPTIONS = {
  breakMin: [5, 10, 15, 30],
  noticeHours: [2, 12, 24, 48],
  bookAheadDays: [7, 14, 30, 60, 90],
} as const satisfies Record<keyof BookingRules, readonly number[]>;

/** One rule's value: one of its dropdown choices. */
function ruleValue(options: readonly number[]) {
  return z.number().refine((value) => options.includes(value));
}

/** "HH:mm", 24-hour. */
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** "YYYY-MM-DD". */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * C25 — a new range for one day: it ends after it starts and stays clear of the day's other ranges.
 * Touching counts as overlapping, as in Figma's time list ("6:00 PM · In use" after a 3:00 – 6:00 PM range).
 */
export function newTimeRangeSchema(dayRanges: TimeRange[]) {
  return z
    .object({ start: timeOfDay, end: timeOfDay })
    .refine((range) => range.end > range.start, { path: ["end"] })
    .refine((range) => dayRanges.every((other) => range.end < other.start || range.start > other.end), {
      path: ["start"],
    });
}

/** C27 — "Add unavailable days": a picked range (inclusive) and an optional note. */
export const unavailableDaysSchema = z
  .object({ from: isoDate, to: isoDate, note: z.string().trim() })
  .refine((days) => days.to >= days.from, { path: ["to"] });
export type UnavailableDaysValues = z.infer<typeof unavailableDaysSchema>;

/** One day's ranges: each ends after it starts, and none overlap or touch (the C25 rule). */
const dayRangesSchema = z
  .array(z.object({ start: timeOfDay, end: timeOfDay }))
  .refine((ranges) => ranges.every((range) => range.end > range.start))
  .refine((ranges) => {
    const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
    return sorted.every((range, i) => i === 0 || range.start > sorted[i - 1]!.end);
  });

/** PUT /api/availability — the whole C5 page. */
export const availabilitySchema = z.object({
  timeZone: z.literal(TIME_ZONE),
  weekly: z.object({
    0: dayRangesSchema,
    1: dayRangesSchema,
    2: dayRangesSchema,
    3: dayRangesSchema,
    4: dayRangesSchema,
    5: dayRangesSchema,
    6: dayRangesSchema,
  }),
  unavailable: z.array(
    z
      .object({ id: z.string().min(1), from: isoDate, to: isoDate, note: z.string().trim() })
      .refine((days) => days.to >= days.from, { path: ["to"] }),
  ),
  rules: z.object({
    breakMin: ruleValue(RULE_OPTIONS.breakMin),
    noticeHours: ruleValue(RULE_OPTIONS.noticeHours),
    bookAheadDays: ruleValue(RULE_OPTIONS.bookAheadDays),
  }),
});
