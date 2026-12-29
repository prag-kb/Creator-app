from psycopg.errors import UniqueViolation

from app.db import query
from app.errors import AppError

USER_COLUMNS = "id, email, phone, password_hash"


def find_user_by_email(email: str) -> dict | None:
    rows = query(f"SELECT {USER_COLUMNS} FROM users WHERE email = $1", [email])
    return rows[0] if rows else None


def create_user_with_email(email: str, password_hash: str) -> dict:
    try:
        rows = query(
            f"INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING {USER_COLUMNS}",
            [email, password_hash],
        )
    except UniqueViolation as error:
        raise AppError(409, "EMAIL_TAKEN") from error
    return rows[0]
