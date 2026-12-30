from datetime import UTC, datetime

import pytest
import time_machine

from app.availability.defaults import build_default_availability
from app.availability.repository import find_availability, save_availability
from app.availability.schemas import RECOMMENDED_RULES, BookingRules, TimeRange
from app.db import query

URL = "/api/availability"


def sign_up(client, email="aanya@example.com"):
    body = {"email": email, "password": "Creator@123"}
    return client.post("/api/auth/register", json=body).json()["user"]["id"]


def signed_in(new_client, email="aanya@example.com"):
    client = new_client()
    sign_up(client, email)
    return client


def saved_rows():
    return query(
        "SELECT time_zone, weekly, unavailable, break_min, notice_hours, book_ahead_days, updated_at FROM availability"
    )


# The exact JSON the old API saved: text keys "0" to "6" and "from".
OLD_WEEKLY = {
    "0": [],
    "1": [{"start": "10:00", "end": "13:00"}, {"start": "15:00", "end": "18:00"}],
    "2": [],
    "3": [{"start": "10:00", "end": "18:00"}],
    "4": [],
    "5": [],
    "6": [{"start": "11:00", "end": "14:00"}],
}
OLD_UNAVAILABLE = [{"id": "off-1", "from": "2026-12-28", "to": "2026-12-31", "note": "Goa shoot"}]
BODY = {
    "timeZone": "Asia/Kolkata",
    "weekly": OLD_WEEKLY,
    "unavailable": OLD_UNAVAILABLE,
    "rules": {"breakMin": 30, "noticeHours": 2, "bookAheadDays": 90},
}


@pytest.mark.parametrize("method", ["get", "put"])
def test_it_needs_a_session(new_client, method):
    res = new_client().request(method, URL)
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_sign_in_is_checked_before_the_body(new_client):
    assert new_client().put(URL, json={"weekly": 5}).status_code == 401


@time_machine.travel(datetime(2026, 12, 18, 10, 0, tzinfo=UTC), tick=False)
def test_it_returns_figmas_defaults_before_the_first_save(new_client):
    res = signed_in(new_client).get(URL)
    assert res.status_code == 200
    assert res.json()["rules"] == {"breakMin": 15, "noticeHours": 24, "bookAheadDays": 30}
    assert res.json() == build_default_availability(datetime.now(UTC)).model_dump(mode="json", by_alias=True)
    assert res.json()["unavailable"][0]["from"] == "2026-12-28"
    assert saved_rows() == []  # reading saves nothing


def test_a_save_answers_and_reads_back_the_same_week(new_client):
    client = signed_in(new_client)
    edited = client.get(URL).json()
    edited["rules"] = {"breakMin": 30, "noticeHours": 2, "bookAheadDays": 90}
    edited["weekly"]["0"] = [{"start": "09:00", "end": "10:00"}]

    saved = client.put(URL, json=edited)
    assert saved.status_code == 200
    assert saved.json() == edited
    assert client.get(URL).json() == edited
    assert len(saved_rows()) == 1


def test_it_saves_the_same_json_as_the_old_api(new_client):
    assert signed_in(new_client).put(URL, json=BODY).status_code == 200
    [row] = saved_rows()
    del row["updated_at"]
    assert row == {
        "time_zone": "Asia/Kolkata",
        "weekly": OLD_WEEKLY,
        "unavailable": OLD_UNAVAILABLE,
        "break_min": 30,
        "notice_hours": 2,
        "book_ahead_days": 90,
    }


def test_it_reads_a_row_saved_by_the_old_api(new_client):
    client = new_client()
    user_id = sign_up(client)
    weekly = (
        '{"0":[],"1":[{"start":"10:00","end":"13:00"},{"start":"15:00","end":"18:00"}],"2":[],'
        '"3":[{"start":"10:00","end":"18:00"}],"4":[],"5":[],"6":[{"start":"11:00","end":"14:00"}]}'
    )
    unavailable = '[{"id":"off-1","from":"2026-12-28","to":"2026-12-31","note":"Goa shoot"}]'
    query(
        "INSERT INTO availability"
        " (user_id, time_zone, weekly, unavailable, break_min, notice_hours, book_ahead_days)"
        " VALUES ($1, 'Asia/Kolkata', $2::text::jsonb, $3::text::jsonb, 30, 2, 90)",
        [user_id, weekly, unavailable],
    )
    assert client.get(URL).json() == BODY


def test_the_first_save_sets_bookings_up(new_client):
    client = signed_in(new_client)
    assert client.get("/api/bookings").json()["isSetUp"] is False
    client.put(URL, json=client.get(URL).json())
    assert client.get("/api/bookings").json()["isSetUp"] is True


def test_a_second_save_replaces_the_first(new_client):
    client = signed_in(new_client)
    client.put(URL, json=BODY)
    [first] = saved_rows()
    changed = BODY | {
        "weekly": OLD_WEEKLY | {"2": [{"start": "09:00", "end": "12:00"}]},
        "unavailable": [],
        "rules": {"breakMin": 5, "noticeHours": 48, "bookAheadDays": 7},
    }
    assert client.put(URL, json=changed).status_code == 200
    [second] = saved_rows()
    assert client.get(URL).json() == changed
    assert second["updated_at"] > first["updated_at"]


def test_extra_fields_are_left_out_and_notes_are_trimmed(new_client):
    body = BODY | {
        "admin": True,
        "weekly": OLD_WEEKLY | {"7": []},
        "unavailable": [OLD_UNAVAILABLE[0] | {"note": "  Goa shoot  ", "color": "red"}],
    }
    res = signed_in(new_client).put(URL, json=body)
    assert res.json() == BODY
    assert saved_rows()[0]["unavailable"] == OLD_UNAVAILABLE
    assert saved_rows()[0]["weekly"] == OLD_WEEKLY


def test_each_user_has_their_own_week(new_client):
    first = signed_in(new_client)
    second = signed_in(new_client, "vikram@example.com")
    first.put(URL, json=BODY)
    assert second.get(URL).json()["rules"]["breakMin"] == 15


def overlapping_hours():
    ranges = [{"start": "10:00", "end": "13:00"}, {"start": "12:00", "end": "15:00"}]
    return BODY | {"weekly": OLD_WEEKLY | {"1": ranges}}


@pytest.mark.parametrize(
    "body",
    [
        BODY | {"rules": BODY["rules"] | {"breakMin": 11}},
        overlapping_hours(),
        BODY | {"timeZone": "UTC"},
        {},
        [],
        None,
    ],
)
def test_a_bad_body_is_400_and_saves_nothing(new_client, body):
    res = signed_in(new_client).put(URL, json=body)
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"
    assert saved_rows() == []


# As before: 400 for half an emoji (the database error 22P02), 500 for a NUL character (22P05).
@pytest.mark.parametrize(("text", "status"), [(b"\\ud800", 400), (b"\\u0000", 500)])
def test_text_the_database_cannot_hold_saves_nothing(new_client, text, status):
    body = (
        b'{"timeZone":"Asia/Kolkata","weekly":{"0":[],"1":[],"2":[],"3":[],"4":[],"5":[],"6":[]},'
        b'"unavailable":[{"id":"x","from":"2026-12-28","to":"2026-12-28","note":"a' + text + b'"}],'
        b'"rules":{"breakMin":15,"noticeHours":24,"bookAheadDays":30}}'
    )
    res = signed_in(new_client).put(URL, content=body, headers={"content-type": "application/json"})
    assert res.status_code == status
    assert saved_rows() == []


def test_nothing_is_found_before_the_first_save_and_saving_returns_the_same_hours(new_client):
    user_id = sign_up(new_client())
    assert find_availability(user_id) is None

    value = build_default_availability(datetime.now(UTC))
    value.weekly[0] = [TimeRange(start="09:00", end="10:00")]
    value.rules = BookingRules(break_min=30, notice_hours=2, book_ahead_days=90)
    save_availability(user_id, value)
    assert find_availability(user_id) == value
    assert value.rules != RECOMMENDED_RULES
