"""Undo reverses what one request to the agent changed. The tests run the agent's tools directly, without a model."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
import time_machine

from ai.agent.calendar_toolbox import CalendarToolbox
from app.agent import undo_service
from app.agent.creator_calendar import RealCalendar
from app.db import query
from app.events.setup import events_service
from app.ist_time import ist_date_string

DAY = ist_date_string(datetime.now(UTC), 20)
LATER_DAY = ist_date_string(datetime.now(UTC), 22)
SHOOT = {"title": "Studio shoot", "type": "shoot", "date": DAY, "start": "10:00", "end": "12:00"}
UNKNOWN_ID = "00000000-0000-7000-8000-000000000000"


def sign_up(client, email="creator@example.com"):
    client.post("/api/auth/register", json={"email": email, "password": "Creator@123"})
    return client


@pytest.fixture
def signed_in(new_client):
    return sign_up(new_client())


@pytest.fixture
def user_id(signed_in):
    return query("SELECT id FROM users")[0]["id"]


class Request:
    """One message to the agent: its tools, and the id that Undo needs."""

    def __init__(self, user_id):
        self.id = str(uuid4())
        self.toolbox = CalendarToolbox(RealCalendar(user_id, self.id))

    def run(self, tool, **tool_input):
        result = self.toolbox.run(tool, tool_input)
        assert "error" not in result
        return result


@pytest.fixture
def new_request(user_id):
    return lambda: Request(user_id)


def undo(client, request_id):
    return client.post(f"/api/agent/requests/{request_id}/undo")


def saved_events():
    return query("SELECT * FROM events ORDER BY id")


def titles():
    return [event["title"] for event in saved_events()]


def saved_actions():
    return query("SELECT kind, before, after, undone_at FROM agent_actions ORDER BY id")


def find_event(user_id, title):
    [event] = [event for event in events_service.get_overview(user_id).events if event.title == title]
    return event


def edit(client, event, **changes):
    sent = event.model_dump(mode="json", by_alias=True) | changes
    assert client.put(f"/api/events/{event.id}", json=sent).status_code == 200


@pytest.fixture
def add_call(user_id):
    """An accepted 30-minute call at 10:00 on the day of the shoot."""

    def add():
        rows = query(
            """INSERT INTO bookings (creator_id, booker, person_name, person_handle, history, fan_since, mode,
                                     duration_min, price, starts_at, requested_at, message, full_message, status)
               VALUES ($1, 'fan', 'Test Fan', '@fan', '-', '-', 'video', 30, 100, $2, now(), '-', '-', 'accepted')
               RETURNING id""",
            [user_id, f"{DAY}T10:00:00+05:30"],
        )
        return rows[0]["id"]

    return add


def find_call(call_id):
    return query("SELECT starts_at, new_time_to_confirm, status FROM bookings WHERE id = $1", [call_id])[0]


def test_it_reverses_everything_one_request_changed_and_nothing_from_another(signed_in, new_request):
    first = new_request()
    first.run("create_event", **SHOOT)
    before = saved_events()

    second = new_request()
    period = f"{DAY} to {ist_date_string(datetime.now(UTC), 30)}"
    second.run("plan_events", title="Reel", type="shoot", count=4, minutes=60, period=period)
    second.run("list_schedule", period=DAY)
    second.run("move_event", name="studio", date=LATER_DAY, start="15:00")
    second.run("move_event", name="studio", date=LATER_DAY, start="18:00")
    assert len(saved_events()) == 5

    undone = undo(signed_in, second.id)
    assert (undone.status_code, undone.json()) == (200, {"leftAlone": []})
    assert saved_events() == before

    undo(signed_in, first.id)
    assert saved_events() == []


def test_it_puts_back_an_event_and_a_call_that_had_to_move(signed_in, new_request, add_call):
    new_request().run("create_event", **SHOOT | {"start": "10:30"})
    call_id = add_call()
    before = (saved_events(), find_call(call_id))

    request = new_request()
    result = request.run("create_event", **SHOOT, priority="high")
    assert len(result["moved"]) == 2
    assert find_call(call_id)["new_time_to_confirm"] is True

    assert undo(signed_in, request.id).json() == {"leftAlone": []}
    assert (saved_events(), find_call(call_id)) == before


def test_it_leaves_a_call_alone_once_its_new_time_is_confirmed(signed_in, new_request, add_call):
    call_id = add_call()
    request = new_request()
    request.run("create_event", **SHOOT, priority="high")
    assert signed_in.post(f"/api/bookings/{call_id}/confirm-time").status_code == 200
    confirmed = find_call(call_id)

    assert undo(signed_in, request.id).json() == {"leftAlone": [{"title": "Call with Test Fan", "reason": "changed"}]}
    assert find_call(call_id) == confirmed
    assert saved_events() == []


def test_it_leaves_events_alone_that_the_creator_edited_or_deleted(signed_in, user_id, new_request):
    request = new_request()
    request.run("create_event", **SHOOT)
    request.run("create_event", **SHOOT | {"title": "Dentist", "date": LATER_DAY})
    request.run("create_event", **SHOOT | {"title": "Reel", "date": LATER_DAY, "start": "15:00", "end": "16:00"})
    edit(signed_in, find_event(user_id, "Studio shoot"), priority="high")
    signed_in.delete(f"/api/events/{find_event(user_id, 'Reel').id}")

    # The last change comes first.
    assert undo(signed_in, request.id).json() == {
        "leftAlone": [{"title": "Reel", "reason": "changed"}, {"title": "Studio shoot", "reason": "changed"}]
    }
    [shoot] = saved_events()
    assert (shoot["title"], shoot["priority"]) == ("Studio shoot", "high")


def test_it_leaves_a_moved_event_alone_that_the_creator_edited(signed_in, user_id, new_request):
    new_request().run("create_event", **SHOOT)
    request = new_request()
    request.run("move_event", name="studio", date=LATER_DAY, start="10:00")
    edit(signed_in, find_event(user_id, "Studio shoot"), title="Beach shoot")
    edited = saved_events()
    assert undo(signed_in, request.id).json() == {"leftAlone": [{"title": "Studio shoot", "reason": "changed"}]}
    assert saved_events() == edited


def test_it_still_works_after_an_unanswered_clash_moved_the_event(signed_in, user_id, new_request):
    new_request().run("create_event", **SHOOT)
    new_request().run("create_event", **SHOOT | {"title": "Dentist", "date": LATER_DAY})
    before = saved_events()

    request = new_request()
    request.run("move_event", name="dentist", date=DAY, start="10:00")

    with time_machine.travel(datetime.now(UTC) + timedelta(minutes=31), tick=False):
        assert find_event(user_id, "Dentist").moved_from is not None
        assert undo(signed_in, request.id).json() == {"leftAlone": []}
    assert saved_events() == before


def test_it_does_not_move_an_event_back_to_a_time_that_is_over(signed_in, new_request):
    new_request().run("create_event", **SHOOT)
    request = new_request()
    request.run("move_event", name="studio", date=LATER_DAY, start="10:00")
    moved = saved_events()

    query(
        """UPDATE agent_actions SET before = before || '{"ends_at": "2020-01-01T00:00:00Z"}' WHERE request_id = $1""",
        [request.id],
    )
    assert undo(signed_in, request.id).json() == {"leftAlone": [{"title": "Studio shoot", "reason": "past"}]}
    assert saved_events() == moved


def test_it_puts_back_the_weekly_hours_and_days_off_unless_the_creator_changed_them(signed_in, new_request):
    def hours():
        return signed_in.get("/api/availability").json()

    defaults = hours()
    first = new_request()
    first.run("block_days", period=DAY, weekdays=[])
    after_first = hours()
    second = new_request()
    second.run("set_weekly_hours", weekdays=["monday"], ranges=[])

    undo(signed_in, second.id)
    assert hours() == after_first
    undo(signed_in, first.id)
    assert hours() == defaults
    assert query("SELECT user_id FROM availability") == []

    third = new_request()
    third.run("block_days", period=DAY, weekdays=[])
    mine = hours() | {"unavailable": []}
    signed_in.put("/api/availability", json=mine)
    assert undo(signed_in, third.id).json() == {
        "leftAlone": [{"title": "Your weekly hours and days off", "reason": "changed"}]
    }
    assert hours() == mine


def test_the_saved_hours_have_the_shape_of_the_old_app(new_request):
    """Undo writes this JSON back to the table, so the website must still be able to read it."""
    request = new_request()
    request.run("block_days", period=DAY, weekdays=[], note="Goa")
    request.run("set_weekly_hours", weekdays=["monday"], ranges=[{"start": "10:00", "end": "13:00"}])

    first, second = saved_actions()
    # A real NULL. With a JSON null, Undo would think that there was something before.
    assert first["before"] is None
    assert query("SELECT count(*) AS count FROM agent_actions WHERE before IS NULL")[0]["count"] == 1
    assert second["before"] == first["after"]

    after = second["after"]
    assert sorted(after) == [
        "book_ahead_days", "break_min", "notice_hours", "time_zone", "unavailable", "user_id", "weekly"
    ]  # fmt: skip
    assert sorted(after["weekly"]) == ["0", "1", "2", "3", "4", "5", "6"]
    assert after["weekly"]["1"] == [{"start": "10:00", "end": "13:00"}]
    goa = after["unavailable"][1]
    assert goa == {"id": goa["id"], "from": DAY, "to": DAY, "note": "Goa"}


def test_it_works_once_and_only_for_the_owner(new_client, signed_in, new_request):
    request = new_request()
    request.run("create_event", **SHOOT)
    other = sign_up(new_client(), "other@example.com")

    assert undo(new_client(), request.id).status_code == 401
    assert undo(new_client(), "not-an-id").status_code == 401  # the session is checked first
    not_theirs = undo(other, request.id)
    assert not_theirs.status_code == 404
    assert not_theirs.json() == undo(signed_in, UNKNOWN_ID).json()  # it doesn't tell that the request exists
    assert undo(signed_in, "not-an-id").status_code == 400
    assert len(saved_events()) == 1

    with ThreadPoolExecutor() as threads:
        presses = list(threads.map(undo, [signed_in] * 2, [request.id] * 2))
    assert sorted(press.status_code for press in presses) == [200, 404]
    assert saved_events() == []


def test_a_half_finished_change_can_be_undone_too(signed_in, user_id):
    request_id = str(uuid4())

    def fail_halfway():
        Request(user_id).toolbox.calendar.add_event("Reel", "shoot", "normal", *tomorrow())
        raise RuntimeError("the connection broke")

    with pytest.raises(RuntimeError, match="the connection broke"):
        undo_service.record_change(user_id, request_id, fail_halfway)
    assert titles() == ["Reel"]
    assert undo(signed_in, request_id).json() == {"leftAlone": []}
    assert saved_events() == []


def tomorrow():
    starts_at = datetime.now(UTC) + timedelta(days=1)
    return starts_at, starts_at + timedelta(hours=1)


def test_undo_changes_nothing_when_one_part_fails(signed_in, new_request, monkeypatch):
    new_request().run("create_event", **SHOOT | {"title": "Reel"})
    request = new_request()
    request.run("create_event", **SHOOT | {"start": "15:00", "end": "16:00"})
    request.run("move_event", name="reel", date=LATER_DAY, start="10:00")
    request.run("block_days", period=DAY, weekdays=[])
    before = (saved_events(), saved_actions(), query("SELECT * FROM availability"))

    def fail(*_args):
        raise RuntimeError("the connection broke")

    # The days off and the reel are put back first, and then deleting the shoot fails.
    monkeypatch.setattr(undo_service, "delete_added_event", fail)
    assert undo(signed_in, request.id).status_code == 500
    assert (saved_events(), saved_actions(), query("SELECT * FROM availability")) == before


def test_an_event_that_comes_back_to_a_taken_time_follows_the_clash_rules(signed_in, new_request):
    new_request().run("create_event", **SHOOT)
    request = new_request()
    request.run("move_event", name="studio", date=LATER_DAY, start="10:00")
    new_request().run("create_event", **SHOOT, priority="high")

    assert undo(signed_in, request.id).json() == {"leftAlone": []}
    old_shoot, high_shoot = saved_events()
    assert old_shoot["moved_from"] == high_shoot["starts_at"]
    assert old_shoot["starts_at"] == high_shoot["ends_at"] + timedelta(minutes=30)


def test_a_call_that_the_creator_accepts_meanwhile_is_not_part_of_the_request(user_id, add_call):
    undo_service.record_change(user_id, UNKNOWN_ID, add_call)
    assert saved_actions() == []


def test_a_move_that_was_already_due_is_not_part_of_the_request(signed_in, user_id, new_request):
    new_request().run("create_event", **SHOOT)
    new_request().run("create_event", **SHOOT | {"title": "Dentist"})
    with time_machine.travel(datetime.now(UTC) + timedelta(minutes=31), tick=False):
        request = new_request()
        # Straight to the calendar, because the toolbox already moves the dentist when it reads the schedule.
        request.toolbox.calendar.add_event("Reel", "shoot", "normal", *tomorrow())
        assert find_event(user_id, "Dentist").moved_from is not None
    rows = query("SELECT after FROM agent_actions WHERE request_id = $1", [request.id])
    assert [row["after"]["title"] for row in rows] == ["Reel"]
