import { PROFILE_MESSAGES, type ProfileFields } from "@purplemerit/shared";
import { isUniqueViolation, query } from "../../db/pool.js";
import { AppError } from "../../lib/AppError.js";

export type StoredAvatar = { mime: string; bytes: Buffer; updatedAt: Date };

export type ProfileRepository = {
  usernamesTaken(candidates: string[], exceptUserId: string): Promise<Set<string>>;
  upsertAvatar(userId: string, avatar: { mime: string; bytes: Buffer; size: number }): Promise<{ updatedAt: Date }>;
  getAvatar(userId: string): Promise<StoredAvatar | null>;
  hasAvatar(userId: string): Promise<boolean>;
  saveProfile(userId: string, fields: ProfileFields, completedAt: Date): Promise<void>;
};

export const profileRepository: ProfileRepository = {
  async usernamesTaken(candidates, exceptUserId) {
    const rows = await query<{ username: string }>(
      "SELECT username FROM users WHERE username = ANY($1::text[]) AND id <> $2",
      [candidates, exceptUserId],
    );
    return new Set(rows.map((row) => row.username));
  },

  async upsertAvatar(userId, { mime, bytes, size }) {
    // On conflict the set_updated_at trigger refreshes updated_at, which versions the avatar URL.
    const [row] = await query<{ updatedAt: Date }>(
      `INSERT INTO avatars (user_id, mime, bytes, size) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, size = EXCLUDED.size
       RETURNING updated_at AS "updatedAt"`,
      [userId, mime, bytes, size],
    );
    return { updatedAt: row!.updatedAt };
  },

  async getAvatar(userId) {
    const [row] = await query<StoredAvatar>(
      `SELECT mime, bytes, updated_at AS "updatedAt" FROM avatars WHERE user_id = $1`,
      [userId],
    );
    return row ?? null;
  },

  async hasAvatar(userId) {
    const [row] = await query<{ exists: boolean }>(
      "SELECT EXISTS (SELECT 1 FROM avatars WHERE user_id = $1) AS exists",
      [userId],
    );
    return row!.exists;
  },

  async saveProfile(userId, fields, completedAt) {
    try {
      await query(
        `UPDATE users SET first_name = $2, last_name = $3, username = $4, profile_completed_at = $5 WHERE id = $1`,
        [userId, fields.firstName, fields.lastName, fields.username, completedAt],
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, "USERNAME_TAKEN", PROFILE_MESSAGES.usernameTaken);
      throw error;
    }
  },
};
