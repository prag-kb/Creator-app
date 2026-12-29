from app.db import query, transaction
from app.site.schemas import SiteThemeBody


def save_theme(user_id: str, theme: SiteThemeBody) -> None:
    # Both or neither: a saved theme must also mark the website step as done.
    with transaction() as conn:
        query(
            """INSERT INTO sites (user_id, color_id, font_id) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET color_id = EXCLUDED.color_id, font_id = EXCLUDED.font_id""",
            [user_id, theme.color_id, theme.font_id],
            conn,
        )
        query("UPDATE users SET site_completed_at = now() WHERE id = $1", [user_id], conn)
