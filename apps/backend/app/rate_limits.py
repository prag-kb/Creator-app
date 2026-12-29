from fastapi import Request
from limits import parse
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter

from app.config import settings
from app.errors import AppError

TEN_A_MINUTE = parse("10/minute")
limiter = FixedWindowRateLimiter(MemoryStorage())


def limit(name: str):
    """At most 10 requests a minute from one visitor. Routes with the same name share the count."""

    def check(request: Request) -> None:
        visitor = request.client.host if request.client else ""
        if settings.rate_limit_enabled and not limiter.hit(TEN_A_MINUTE, name, visitor):
            raise AppError(429, "RATE_LIMITED", "Too many requests. Please try again shortly.")

    return check


limit_auth = limit("auth")
limit_ai = limit("ai")
