from datetime import datetime, timedelta

from fastapi import Response

from app.config import settings

SESSION_COOKIE = "creatorapp_session"
SESSION_TTL = timedelta(days=30)
SECURE = "; Secure" if settings.environment == "production" else ""


def set_session_cookie(response: Response, token: str, expires_at: datetime) -> None:
    response.set_cookie(SESSION_COOKIE, token, expires=expires_at, httponly=True, samesite="lax", secure=bool(SECURE))


def clear_session_cookie(response: Response) -> None:
    # Written by hand, because delete_cookie() writes creatorapp_session="" and an old test checks the exact text.
    response.headers.append(
        "Set-Cookie",
        f"{SESSION_COOKIE}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly{SECURE}; SameSite=Lax",
    )
