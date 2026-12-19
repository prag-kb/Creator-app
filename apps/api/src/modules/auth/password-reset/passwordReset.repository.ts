import { query } from "../../../db/pool.js";

export type PasswordResetRepository = {
  create(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
};

export const passwordResetRepository: PasswordResetRepository = {
  async create({ userId, tokenHash, expiresAt }) {
    await query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)", [
      userId,
      tokenHash,
      expiresAt,
    ]);
  },
};
