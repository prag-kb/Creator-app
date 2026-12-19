import { z } from "zod";
import type { TimeRange } from "@/types/bookings";

/* Availability schemas. Figma designs no error messages here, so failing values only keep the confirm button disabled. */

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
    .refine(
      (range) =>
        dayRanges.every(
          (other) => range.end < other.start || range.start > other.end,
        ),
      {
        path: ["start"],
      },
    );
}

/** C27 — "Add unavailable days": a picked range (inclusive) and an optional note. */
export const unavailableDaysSchema = z
  .object({ from: isoDate, to: isoDate, note: z.string().trim() })
  .refine((days) => days.to >= days.from, { path: ["to"] });
export type UnavailableDaysValues = z.infer<typeof unavailableDaysSchema>;
