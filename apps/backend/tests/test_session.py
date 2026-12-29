from datetime import timedelta

import pytest
import time_machine

from app.auth.session import end_session, require_user, start_session
from app.db import query
from app.errors import AppError
from app.session_cookie import SESSION_TTL


def create_user() -> str:
    return query("INSERT INTO users (email) VALUES ('creator@example.com') RETURNING id")[0]["id"]


def assert_signed_out(token: str):
    with pytest.raises(AppError) as error:
        require_user(token)
    assert error.value.code == "UNAUTHENTICATED"


def test_a_session_stops_working_after_it_expires():
    with time_machine.travel("2026-12-29T10:00:00Z", tick=False) as clock:
        user_id = create_user()
        token, _expires_at = start_session(user_id)
        assert require_user(token) == user_id
        clock.shift(SESSION_TTL + timedelta(milliseconds=1))
        assert_signed_out(token)


def test_a_session_stops_working_after_it_is_ended():
    token, _expires_at = start_session(create_user())
    end_session(token)
    assert_signed_out(token)


def test_the_database_keeps_only_the_hash_of_the_token():
    token, _expires_at = start_session(create_user())
    assert query("SELECT 1 FROM sessions WHERE token_hash = $1", [token]) == []
