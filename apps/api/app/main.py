from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app.account_context.routes import router as account_context_router
from app.agent.routes import router as agent_router
from app.auth.routes import router as auth_router
from app.availability.routes import router as availability_router
from app.bookings.routes import router as bookings_router
from app.config import settings
from app.db import pool
from app.documents.routes import router as documents_router
from app.errors import add_error_handlers, error_response
from app.events.routes import router as events_router
from app.profile.routes import router as profile_router
from app.site.routes import router as site_router

JSON_MAX_BYTES = 100 * 1024
SECURITY_HEADERS = {
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    pool.open()
    yield
    pool.close()


is_production = settings.environment == "production"
app = FastAPI(lifespan=lifespan, openapi_url=None if is_production else "/openapi.json")
add_error_handlers(app)


@app.middleware("http")
async def check_size_and_add_headers(request: Request, call_next):
    is_json = request.headers.get("content-type", "").lower().startswith("application/json")
    # Read it all first: answering while the browser is still sending breaks the connection.
    if is_json and len(await request.body()) > JSON_MAX_BYTES:
        return error_response(413, "VALIDATION_FAILED", "Request body is too large.")
    response = await call_next(request)
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)  # a route can set its own value, as the photo route does
    return response


app.include_router(auth_router, prefix="/api")
app.include_router(account_context_router, prefix="/api")
app.include_router(agent_router, prefix="/api")
app.include_router(availability_router, prefix="/api")
app.include_router(bookings_router, prefix="/api")
app.include_router(documents_router, prefix="/api")
app.include_router(events_router, prefix="/api")
app.include_router(profile_router, prefix="/api")
app.include_router(site_router, prefix="/api")
