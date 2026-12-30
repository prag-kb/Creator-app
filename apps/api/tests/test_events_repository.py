"""The SQL of the events, called directly. Undo for the agent (later) relies on edited_at and time_set_at."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta

import pytest

from app.db import query
from app.events.clash import Slot
from app.events.repository import add_event, find_calendar, find_events, move_item, update_event
from app.events.schemas import EventInput

ADDED = datetime(2027, 1, 7, 4, 30, tzinfo=UTC)
LATER = ADDED + timedelta(hours=1)
STARTS = datetime(2027, 1, 8, 9, 30, tzinfo=UTC)
SHOOT = EventInput(title="Shoot", type="shoot", starts_at=STARTS, ends_at=STARTS + timedelta(hours=2))
NEW_SLOT = Slot(STARTS + timedelta(hours=5), STARTS + timedelta(hours=7))


def create_user(email="creator@example.com"):
    return query("INSERT INTO users (email) VALUES ($1) RETURNING id", [email])[0]["id"]


@pytest.fixture
def user_id():
    return create_user()


def add_call(user_id, status="accepted"):
    query(
        """INSERT INTO bookings (creator_id, booker, person_name, person_handle, history, fan_since, mode, duration_min,
                                 price, starts_at, requested_at, message, full_message, status)
           VALUES ($1, 'fan', 'Meera Iyer', '@meera', '', '', 'video', 30, 500, $2, $3, '', '', $4)""",
        [user_id, STARTS, ADDED, status],
    )


def saved_event():
    return query("SELECT id, starts_at, ends_at, moved_from, time_set_at, edited_at FROM events")[0]


def saved_call():
    return query("SELECT starts_at, new_time_to_confirm FROM bookings")[0]


def test_a_move_by_the_app_sets_time_set_at_and_moved_from_but_not_edited_at(user_id):
    add_event(user_id, SHOOT, ADDED)
    before = saved_event()
    [item] = find_calendar(user_id, ADDED)
    move_item(user_id, item, NEW_SLOT, LATER)
    after = saved_event()
    assert (after["starts_at"], after["ends_at"]) == (NEW_SLOT.starts_at, NEW_SLOT.ends_at)
    assert after["moved_from"] == STARTS
    assert after["time_set_at"] == LATER
    assert after["edited_at"] == before["edited_at"]


def test_an_edit_by_the_creator_sets_edited_at_and_clears_moved_from(user_id):
    add_event(user_id, SHOOT, ADDED)
    [item] = find_calendar(user_id, ADDED)
    move_item(user_id, item, NEW_SLOT, ADDED)
    assert update_event(user_id, item.id, SHOOT, LATER) is True
    after = saved_event()
    assert after["edited_at"] == LATER
    assert after["moved_from"] is None


def test_an_event_that_has_another_time_by_now_is_not_moved(user_id):
    add_event(user_id, SHOOT, ADDED)
    [item] = find_calendar(user_id, ADDED)
    before = saved_event()
    move_item(user_id, replace(item, starts_at=STARTS - timedelta(hours=1)), NEW_SLOT, LATER)
    assert saved_event() == before


def test_a_call_moves_and_then_needs_a_new_yes(user_id):
    add_call(user_id)
    [item] = find_calendar(user_id, ADDED)
    move_item(user_id, item, NEW_SLOT, LATER)
    assert saved_call() == {"starts_at": NEW_SLOT.starts_at, "new_time_to_confirm": True}


def test_a_call_that_has_another_time_by_now_is_not_moved(user_id):
    add_call(user_id)
    [item] = find_calendar(user_id, ADDED)
    move_item(user_id, replace(item, starts_at=STARTS - timedelta(hours=1)), NEW_SLOT, LATER)
    assert saved_call() == {"starts_at": STARTS, "new_time_to_confirm": False}


def test_a_call_that_was_cancelled_meanwhile_is_not_moved(user_id):
    add_call(user_id)
    [item] = find_calendar(user_id, ADDED)
    query("UPDATE bookings SET status = 'cancelled'")
    move_item(user_id, item, NEW_SLOT, LATER)
    assert saved_call() == {"starts_at": STARTS, "new_time_to_confirm": False}


def test_the_calendar_has_only_the_events_and_calls_of_this_creator(user_id):
    other_user_id = create_user("other@example.com")
    add_event(other_user_id, SHOOT, ADDED)
    add_call(other_user_id)
    assert find_calendar(user_id, ADDED) == []
    assert sorted(item.kind for item in find_calendar(other_user_id, ADDED)) == ["call", "event"]


def test_events_and_calls_that_are_over_are_left_out(user_id):
    add_event(user_id, SHOOT, ADDED)
    add_call(user_id)
    call_ends = STARTS + timedelta(minutes=30)
    just_before = SHOOT.ends_at - timedelta(milliseconds=1)
    assert len(find_calendar(user_id, call_ends - timedelta(milliseconds=1))) == 2
    assert [item.kind for item in find_calendar(user_id, call_ends)] == ["event"]
    assert len(find_events(user_id, just_before)) == 1
    assert find_events(user_id, SHOOT.ends_at) == []
    assert find_calendar(user_id, SHOOT.ends_at) == []
