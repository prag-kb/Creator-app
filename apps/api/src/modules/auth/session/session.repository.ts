import { query } from "../../../db/pool.js";

export type SessionRepository = {
  create(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findActive(tokenHash: string, now: Date): Promise<{ userId: string } | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
};

export const sessionRepository: SessionRepository = {
  async create({ userId, tokenHash, expiresAt }) {
    await query("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [
      userId,
      tokenHash,
      expiresAt,
    ]);
  },

  async findActive(tokenHash, now) {
    const [session] = await query<{ userId: string }>(
      `SELECT user_id AS "userId" FROM sessions WHERE token_hash = $1 AND expires_at > $2`,
      [tokenHash, now],
    );
    return session ?? null;
  },

  async deleteByTokenHash(tokenHash) {
    await query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
  },
};
