"""The rules that the events table itself keeps."""

import pytest
from psycopg.errors import CheckViolation, InvalidTextRepresentation

from app.db import query


@pytest.fixture
def user_id():
    return query("INSERT INTO users (email) VALUES ('creator@example.com') RETURNING id")[0]["id"]


def add_event(user_id, title, priority, ends_at="2027-01-08T11:30:00Z"):
    query(
        """INSERT INTO events (creator_id, title, type, priority, starts_at, ends_at)
           VALUES ($1, $2, 'shoot', $3, '2027-01-08T09:30:00Z', $4)""",
        [user_id, title, priority, ends_at],
    )


def test_priority_starts_as_normal(user_id):
    [event] = query(
        """INSERT INTO events (creator_id, title, type, starts_at, ends_at)
           VALUES ($1, 'Studio shoot', 'shoot', '2027-01-08T09:30:00Z', '2027-01-08T11:30:00Z') RETURNING priority""",
        [user_id],
    )
    assert event["priority"] == "normal"


def test_it_refuses_an_event_that_ends_before_it_starts_and_an_unknown_priority(user_id):
    with pytest.raises(CheckViolation, match="events_end_after_start"):
        add_event(user_id, "Backwards", "normal", "2027-01-08T09:00:00Z")
    with pytest.raises(InvalidTextRepresentation, match="invalid input value for enum priority"):
        add_event(user_id, "Urgent", "urgent")


def test_it_sorts_high_normal_low(user_id):
    for priority in ["normal", "low", "high"]:
        add_event(user_id, priority, priority)
    events = query("SELECT title FROM events ORDER BY priority DESC")
    assert [event["title"] for event in events] == ["high", "normal", "low"]


def test_deleting_an_account_deletes_its_events(user_id):
    add_event(user_id, "Studio shoot", "normal")
    query("DELETE FROM users WHERE id = $1", [user_id])
    assert query("SELECT id FROM events") == []
