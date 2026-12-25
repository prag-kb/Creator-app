import { query } from "../../../db/pool.js";

export async function saveSession(userId: string, tokenHash: string, expiresAt: Date) {
  await query("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [
    userId,
    tokenHash,
    expiresAt,
  ]);
}

export async function findSession(tokenHash: string, now: Date) {
  const [session] = await query<{ userId: string }>(
    `SELECT user_id AS "userId" FROM sessions WHERE token_hash = $1 AND expires_at > $2`,
    [tokenHash, now],
  );
  return session ?? null;
}

export async function deleteSession(tokenHash: string) {
  await query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
}
