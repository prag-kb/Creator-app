import hashlib
import secrets
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Cookie, Depends

from app.db import query
from app.errors import AppError
from app.session_cookie import SESSION_TTL


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def start_session(user_id: str) -> tuple[str, datetime]:
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + SESSION_TTL
    query(
        "INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
        [user_id, sha256(token), expires_at],
    )
    return token, expires_at


def end_session(token: str) -> None:
    query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)])


def require_user(creatorapp_session: Annotated[str | None, Cookie()] = None) -> str:
    """Lets only signed-in users through, and gives the route their id."""
    rows = query(
        "SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > $2",
        [sha256(creatorapp_session or ""), datetime.now(UTC)],
    )
    if not rows:
        raise AppError(401, "UNAUTHENTICATED", "Please sign in.")
    return rows[0]["user_id"]


CurrentUser = Annotated[str, Depends(require_user)]
