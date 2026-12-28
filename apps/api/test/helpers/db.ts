import { pool, query } from "../../src/db/pool.js";

export async function resetDb(): Promise<void> {
  await query(
    "TRUNCATE users, sessions, otp_codes, password_resets, avatars, sites, bookings, events, availability, document_passages CASCADE",
  );
}

export async function closeDb(): Promise<void> {
  await pool.end();
}

// Adds a user straight into the database and returns the id.
export async function createUser(email = "creator@example.com", username: string | null = null) {
  const [user] = await query<{ id: string }>("INSERT INTO users (email, username) VALUES ($1, $2) RETURNING id", [
    email,
    username,
  ]);
  return user!.id;
}
