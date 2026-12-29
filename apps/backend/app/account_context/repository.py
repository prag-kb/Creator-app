from app.db import query


def find_account_context(user_id: str) -> dict | None:
    rows = query(
        """SELECT u.id, u.email, u.phone,
                  u.first_name, u.last_name, u.username,
                  u.profile_completed_at,
                  a.updated_at AS avatar_updated_at,
                  s.color_id, s.font_id
             FROM users u
             LEFT JOIN avatars a ON a.user_id = u.id
             LEFT JOIN sites s ON s.user_id = u.id
            WHERE u.id = $1""",
        [user_id],
    )
    return rows[0] if rows else None
