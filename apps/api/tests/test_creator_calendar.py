"""The agent's tools with the real calendar of a creator, as saved in the database."""

import re
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from ai.agent.calendar_toolbox import CalendarToolbox
from ai.agent.creator_calendar import DaysOff, TimeRange
from ai.agent.tool import ToolError
from app.agent.creator_calendar import RealCalendar
from app.availability.defaults import build_default_availability
from app.availability.repository import find_availability, save_availability
from app.availability.schemas import BookingRules
from app.db import query
from app.events.setup import events_service
from app.ist_time import ist_date_string, ist_wall_clock

NOW = datetime.now(UTC)
DAY = ist_date_string(NOW, 20)
SHOOT = {"title": "Studio shoot", "type": "shoot", "date": DAY, "start": "10:00", "end": "12:00"}


def create_user(email="creator@example.com"):
    return query("INSERT INTO users (email) VALUES ($1) RETURNING id", [email])[0]["id"]


def calendar_of(user_id):
    return RealCalendar(user_id, str(uuid4()))


def toolbox_for(user_id):
    return CalendarToolbox(calendar_of(user_id))


@pytest.fixture
def user_id():
    return create_user()


@pytest.fixture
def toolbox(user_id):
    return toolbox_for(user_id)


def test_it_follows_the_same_clash_rules_as_the_form(toolbox):
    first = toolbox.run("create_event", SHOOT)
    assert [one["title"] for one in first["saved"]] == ["Studio shoot"]
    assert first["clashes"] == []

    # The same priority: it is saved, and waits for an answer.
    [dentist] = toolbox.run("create_event", {**SHOOT, "title": "Dentist"})["saved"]
    assert dentist["title"] == "Dentist"
    assert re.search(f"Clashes with Studio shoot.*{DAY}, 12:30 PM to 2:30 PM", dentist["clash"])

    # A higher priority keeps the time, and both others move at once.
    result = toolbox.run("create_event", {**SHOOT, "title": "Brand shoot", "priority": "high"})
    [brand_shoot] = result["saved"]
    assert brand_shoot["title"] == "Brand shoot"
    assert "10:00 AM to 12:00 PM" in brand_shoot["when"]
    assert result["clashes"] == []
    assert len(result["moved"]) == 2


def test_it_finds_free_times_around_events_and_none_on_a_day_off(toolbox):
    def find(minutes):
        free = toolbox.run("find_free_times", {"period": DAY, "minutes": minutes})
        return [(one["date"], one["start"], one["end"]) for one in free]

    toolbox.run("create_event", SHOOT)
    assert find(60) == [(DAY, "08:00", "10:00"), (DAY, "12:00", "21:00")]
    assert find(180) == [(DAY, "12:00", "21:00")]
    toolbox.run("block_days", {"period": DAY, "weekdays": []})
    assert find(60) == []


def test_it_finds_free_times_from_the_first_to_the_last_date(user_id):
    free = calendar_of(user_id).find_free_times(DAY, ist_date_string(NOW, 22), 60)
    assert [one.date for one in free] == [ist_date_string(NOW, days) for days in (20, 21, 22)]


def test_it_lists_the_demo_calls_and_requests_of_this_creator_in_time_order(user_id):
    schedule = calendar_of(user_id).get_schedule()
    assert [(item.kind, item.title) for item in schedule] == [
        ("call", "Call with Kabir Singh"),
        ("call", "Call with Ananya Rao"),
        ("request", "Request from Priya Sharma"),
        ("request", "Request from Rohan Mehta"),
        ("call", "Call with Meera Iyer"),
    ]
    priya = schedule[2]
    assert priya.starts_at == ist_wall_clock(NOW, 3, "16:00")
    assert priya.ends_at - priya.starts_at == timedelta(minutes=30)
    assert (priya.priority, priya.clash) == ("normal", None)


def test_it_can_not_see_or_move_the_event_of_another_creator(user_id, toolbox):
    other_id = create_user("other@example.com")
    toolbox_for(other_id).run("create_event", SHOOT)
    [event] = events_service.get_overview(other_id).events

    assert toolbox.run("list_schedule", {"period": DAY}) == []
    for name in ["event-1", event.id, "Studio shoot"]:
        assert "error" in toolbox.run("move_event", {"name": name, "date": DAY, "start": "15:00"})
        assert "error" in toolbox.run("cancel", {"name": name})
    with pytest.raises(ToolError, match="^This event is gone$"):
        calendar_of(user_id).move_event(event.id, event.starts_at, event.ends_at)
    assert events_service.get_overview(other_id).events == [event]


def test_a_move_changes_only_the_time(user_id):
    calendar = calendar_of(user_id)
    starts_at = ist_wall_clock(NOW, 20, "10:00")
    calendar.add_event("Reel", "blocked", "high", starts_at, starts_at + timedelta(hours=1))
    [before] = events_service.get_overview(user_id).events
    later = starts_at + timedelta(days=1)
    calendar.move_event(before.id, later, later + timedelta(hours=1))
    [after] = events_service.get_overview(user_id).events
    assert after == before.model_copy(update={"starts_at": later, "ends_at": later + timedelta(hours=1)})


@pytest.mark.parametrize(
    ("starts_at", "message"),
    [
        (NOW - timedelta(days=1), "This event is already over"),
        (datetime(9999, 1, 1, tzinfo=UTC), "This year is out of range."),
    ],
)
def test_the_model_hears_why_an_event_was_refused(user_id, starts_at, message):
    with pytest.raises(ToolError, match=f"^{re.escape(message)}$"):
        calendar_of(user_id).add_event("Shoot", "shoot", "normal", starts_at, starts_at + timedelta(hours=1))


def test_before_the_first_save_the_agent_sees_the_default_hours(user_id):
    availability = calendar_of(user_id).get_availability()
    assert availability.weekly[0] == []
    assert availability.weekly[1] == [TimeRange("10:00", "13:00"), TimeRange("15:00", "18:00")]
    assert availability.unavailable == [
        DaysOff("off-travelling", ist_date_string(NOW, 10), ist_date_string(NOW, 13), "Travelling")
    ]


def test_saving_keeps_the_rules_and_only_changes_what_the_agent_changed(user_id):
    mine = build_default_availability(NOW)
    mine.rules = BookingRules(break_min=5, notice_hours=48, book_ahead_days=90)
    save_availability(user_id, mine)

    calendar = calendar_of(user_id)
    seen = calendar.get_availability()
    goa = DaysOff("goa", DAY, DAY, "Goa")
    monday = [TimeRange("09:00", "11:00")]
    calendar.save_availability(replace(seen, weekly={**seen.weekly, 1: monday}, unavailable=[*seen.unavailable, goa]))

    expected = mine.model_dump(by_alias=True)
    expected["weekly"][1] = [{"start": "09:00", "end": "11:00"}]
    expected["unavailable"].append({"id": "goa", "from": DAY, "to": DAY, "note": "Goa"})
    assert find_availability(user_id).model_dump(by_alias=True) == expected


@pytest.mark.parametrize(
    "ranges",
    [
        [TimeRange("15:00", "10:00")],
        [TimeRange("10:00", "12:00"), TimeRange("11:00", "13:00")],
        [TimeRange("10:00", "12:00"), TimeRange("12:00", "13:00")],
    ],
)
def test_wrong_hours_are_refused_and_nothing_is_saved(user_id, ranges):
    calendar = calendar_of(user_id)
    seen = calendar.get_availability()
    with pytest.raises(ToolError) as refused:
        calendar.save_availability(replace(seen, weekly={**seen.weekly, 1: ranges}))
    assert str(refused.value) == "Each range must end after it starts, and ranges can't overlap or touch"
    assert find_availability(user_id) is None
    assert query("SELECT id FROM agent_actions") == []
