import { query } from "../../db/pool.js";

type Me = {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  profileCompletedAt: Date | null;
  avatarUpdatedAt: Date | null;
  colorId: string | null;
  fontId: string | null;
};

export async function findMe(userId: string) {
  const [me] = await query<Me>(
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
  return me ?? null;
}
