import { query } from "../../db/pool.js";

type MeRecord = {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  profileCompletedAt: Date | null;
  avatarUpdatedAt: Date | null;
  site: { colorId: string; fontId: string } | null;
};

type MeRow = Omit<MeRecord, "site"> & { colorId: string | null; fontId: string | null };

export type MeRepository = { findMe(userId: string): Promise<MeRecord | null> };

export const meRepository: MeRepository = {
  async findMe(userId) {
    const [row] = await query<MeRow>(
      `SELECT u.id, u.email, u.phone,
              u.first_name AS "firstName", u.last_name AS "lastName", u.username,
              u.profile_completed_at AS "profileCompletedAt",
              a.updated_at AS "avatarUpdatedAt",
              s.color_id AS "colorId", s.font_id AS "fontId"
         FROM users u
         LEFT JOIN avatars a ON a.user_id = u.id
         LEFT JOIN sites s ON s.user_id = u.id
        WHERE u.id = $1`,
      [userId],
    );
    if (!row) return null;
    const { colorId, fontId, ...user } = row;
    return { ...user, site: colorId && fontId ? { colorId, fontId } : null };
  },
};
