import type { Availability } from "@purplemerit/shared";
import { query } from "../../db/pool.js";

export async function findAvailability(userId: string) {
  const [availability] = await query<Availability>(
    `SELECT time_zone AS "timeZone", weekly, unavailable,
            json_build_object(
              'breakMin', break_min,
              'noticeHours', notice_hours,
              'bookAheadDays', book_ahead_days
            ) AS rules
       FROM availability
      WHERE user_id = $1`,
    [userId],
  );
  return availability ?? null;
}

// Adds the row the first time, and replaces it after that.
export async function saveAvailability(userId: string, { timeZone, weekly, unavailable, rules }: Availability) {
  await query(
    `INSERT INTO availability (user_id, time_zone, weekly, unavailable, break_min, notice_hours, book_ahead_days)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE
       SET time_zone = EXCLUDED.time_zone,
           weekly = EXCLUDED.weekly,
           unavailable = EXCLUDED.unavailable,
           break_min = EXCLUDED.break_min,
           notice_hours = EXCLUDED.notice_hours,
           book_ahead_days = EXCLUDED.book_ahead_days`,
    [
      userId,
      timeZone,
      JSON.stringify(weekly),
      JSON.stringify(unavailable),
      rules.breakMin,
      rules.noticeHours,
      rules.bookAheadDays,
    ],
  );
}
