import { pool, query } from "../../src/db/pool.js";

export async function resetDb(): Promise<void> {
  await query(
    "TRUNCATE users, sessions, otp_codes, password_resets, avatars, sites, bookings, availability CASCADE",
  );
}

export async function closeDb(): Promise<void> {
  await pool.end();
}
