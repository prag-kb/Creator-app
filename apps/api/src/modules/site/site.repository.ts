import type { SiteTheme } from "@purplemerit/shared";
import { query, withTransaction } from "../../db/pool.js";

export async function saveTheme(userId: string, theme: SiteTheme) {
  await withTransaction(async (client) => {
    await query(
      `INSERT INTO sites (user_id, color_id, font_id) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET color_id = EXCLUDED.color_id, font_id = EXCLUDED.font_id`,
      [userId, theme.colorId, theme.fontId],
      client,
    );
    await query("UPDATE users SET site_completed_at = now() WHERE id = $1", [userId], client);
  });
}
