import { PROFILE_MESSAGES, type ProfileFields } from "@purplemerit/shared";
import { isUniqueViolation, query } from "../../db/pool.js";
import { AppError } from "../../lib/AppError.js";

// Which of these usernames belong to someone else?
export async function findTakenUsernames(usernames: string[], myUserId: string) {
  const rows = await query<{ username: string }>("SELECT username FROM users WHERE username = ANY($1) AND id <> $2", [
    usernames,
    myUserId,
  ]);
  return rows.map((row) => row.username);
}

export async function findAvatar(userId: string) {
  const [avatar] = await query<{ mime: string; bytes: Buffer }>("SELECT mime, bytes FROM avatars WHERE user_id = $1", [
    userId,
  ]);
  return avatar ?? null;
}

export async function saveAvatar(userId: string, mime: string, bytes: Buffer) {
  const [row] = await query<{ updatedAt: Date }>(
    `INSERT INTO avatars (user_id, mime, bytes, size) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, size = EXCLUDED.size
     RETURNING updated_at AS "updatedAt"`,
    [userId, mime, bytes, bytes.length],
  );
  return row!.updatedAt;
}

export async function saveProfile(userId: string, { firstName, lastName, username }: ProfileFields) {
  try {
    await query(
      `UPDATE users
          SET first_name = $2, last_name = $3, username = $4, profile_completed_at = now()
        WHERE id = $1`,
      [userId, firstName, lastName, username],
    );
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(409, "USERNAME_TAKEN", PROFILE_MESSAGES.usernameTaken);
    throw error;
  }
}
