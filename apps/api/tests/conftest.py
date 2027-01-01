from pathlib import Path

import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient

load_dotenv(Path(__file__).parent.parent / ".env.test", override=True)  # before any import from app

from app.config import settings
from app.db import pool, query
from app.main import app
from app.rate_limits import limiter

# Checks the address the app really uses. If something imported the app before the line above, that is still .env.
if "test" not in settings.database_url.rsplit("/", 1)[-1]:
    raise SystemExit("The tests empty the database, so its name must contain 'test'.")

TABLES = (
    "users, sessions, otp_codes, password_resets, avatars, sites, bookings, events, availability, document_passages"
)


@pytest.fixture(scope="session", autouse=True)
def open_pool():
    pool.open()  # once for all tests, because a closed pool can't be opened again
    yield
    pool.close()


@pytest.fixture(autouse=True)
def clean_start():
    query(f"TRUNCATE {TABLES} CASCADE")
    limiter.storage.reset()


@pytest.fixture
def new_client():
    """Each client keeps its own cookies, like a separate browser."""
    # No "with" here: that would close the pool after the first test.
    return lambda: TestClient(app, raise_server_exceptions=False)
