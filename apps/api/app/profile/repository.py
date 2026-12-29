from datetime import datetime

from psycopg.errors import UniqueViolation

from app.db import query
from app.errors import AppError
from app.profile.schemas import USERNAME_TAKEN, ProfileBody


# Which of these usernames belong to someone else?
def find_taken_usernames(usernames: list[str], user_id: str) -> list[str]:
    rows = query("SELECT username FROM users WHERE username = ANY($1) AND id <> $2", [usernames, user_id])
    return [row["username"] for row in rows]


def find_avatar(user_id: str) -> dict | None:
    rows = query("SELECT mime, bytes FROM avatars WHERE user_id = $1", [user_id])
    return rows[0] if rows else None


def save_avatar(user_id: str, mime: str, photo: bytes) -> datetime:
    rows = query(
        """INSERT INTO avatars (user_id, mime, bytes, size) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, size = EXCLUDED.size
     RETURNING updated_at""",
        [user_id, mime, photo, len(photo)],
    )
    return rows[0]["updated_at"]


def save_profile(user_id: str, profile: ProfileBody) -> None:
    try:
        query(
            """UPDATE users
          SET first_name = $2, last_name = $3, username = $4, profile_completed_at = now()
        WHERE id = $1""",
            [user_id, profile.first_name, profile.last_name, profile.username],
        )
    # The database keeps usernames unique, so two people can't take one at the same moment.
    except UniqueViolation as error:
        raise AppError(409, "USERNAME_TAKEN", USERNAME_TAKEN) from error
