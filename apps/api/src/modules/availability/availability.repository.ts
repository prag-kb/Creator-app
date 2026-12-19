import type { Availability } from "@purplemerit/shared";
import { query } from "../../db/pool.js";

/** The whole C5 page: weekly hours and days off as JSON, the three rules as columns. */
export type StoredAvailability = Availability;

type AvailabilityRow = Omit<Availability, "rules"> & { breakMin: number; noticeHours: number; bookAheadDays: number };

export type AvailabilityRepository = {
  find(userId: string): Promise<StoredAvailability | null>;
  exists(userId: string): Promise<boolean>;
  upsert(userId: string, value: StoredAvailability): Promise<void>;
};

export const availabilityRepository: AvailabilityRepository = {
  async find(userId) {
    const [row] = await query<AvailabilityRow>(
      `SELECT time_zone AS "timeZone", weekly, unavailable,
              break_min AS "breakMin", notice_hours AS "noticeHours", book_ahead_days AS "bookAheadDays"
         FROM availability WHERE user_id = $1`,
      [userId],
    );
    if (!row) return null;
    const { breakMin, noticeHours, bookAheadDays, ...rest } = row;
    return { ...rest, rules: { breakMin, noticeHours, bookAheadDays } };
  },

  async exists(userId) {
    const [row] = await query<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM availability WHERE user_id = $1) AS exists",
      [userId],
    );
    return row!.exists;
  },

  async upsert(userId, { timeZone, weekly, unavailable, rules }) {
    await query(
      `INSERT INTO availability (user_id, time_zone, weekly, unavailable, break_min, notice_hours, book_ahead_days)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE
         SET time_zone = EXCLUDED.time_zone, weekly = EXCLUDED.weekly, unavailable = EXCLUDED.unavailable,
             break_min = EXCLUDED.break_min, notice_hours = EXCLUDED.notice_hours,
             book_ahead_days = EXCLUDED.book_ahead_days`,
      [userId, timeZone, JSON.stringify(weekly), JSON.stringify(unavailable), rules.breakMin, rules.noticeHours, rules.bookAheadDays],
    );
  },
};
