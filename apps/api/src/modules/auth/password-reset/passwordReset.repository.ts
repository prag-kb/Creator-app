import { query } from "../../../db/pool.js";

export async function savePasswordReset(userId: string, tokenHash: string, expiresAt: Date) {
  await query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [
    userId,
    tokenHash,
    expiresAt,
  ]);
}
