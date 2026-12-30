from dataclasses import replace
from datetime import UTC, datetime
from itertools import pairwise

import pytest

from ai.agent.calendar_agent import to_json
from ai.agent.calendar_toolbox import CalendarToolbox, Confirmation
from ai.agent.creator_calendar import Availability, DaysOff, FreeTime, ItemClash, ScheduleItem, TimeRange, TimeSlot
from ai.agent.creator_words import CreatorRequest
from ai.agent.tool import ToolError

NOW = datetime(2027, 1, 7, 4, 30, tzinfo=UTC)  # Thursday 7 January, 10 AM in India

CALL = ScheduleItem(
    id="real-call-id",
    kind="call",
    title="Call with Meera Iyer",
    starts_at=datetime(2027, 1, 8, 6, 30, tzinfo=UTC),  # Friday noon in India
    ends_at=datetime(2027, 1, 8, 7, 0, tzinfo=UTC),
    priority="normal",
)


class FakeCalendar:
    """Keeps everything in memory, in place of the creator's real calendar."""

    def __init__(self):
        self.items = [CALL]
        self.types = []  # of the events that were added. A ScheduleItem has no type
        self.free = []
        self.availability = Availability(
            weekly={0: [TimeRange("10:00", "12:00")], 1: [], 2: [], 3: [], 4: [], 5: [], 6: []},
            unavailable=[DaysOff(id="trip", from_date="2027-01-16", to_date="2027-01-16", note="Travelling")],
        )

    def get_schedule(self):
        return self.items

    def add_event(self, title, type, priority, starts_at, ends_at):
        event = ScheduleItem(f"real-event-id-{len(self.items)}", "event", title, starts_at, ends_at, priority)
        self.items = [*self.items, event]
        self.types.append(type)

    def move_event(self, id, starts_at, ends_at):
        self.items = [
            replace(item, starts_at=starts_at, ends_at=ends_at) if item.id == id else item for item in self.items
        ]

    def find_free_times(self, from_date, to_date, minutes):
        return self.free

    def get_availability(self):
        return self.availability

    def save_availability(self, availability):
        for ranges in availability.weekly.values():
            in_order = sorted(ranges, key=lambda one: one.start)
            ends_too_early = any(one.end <= one.start for one in ranges)
            if ends_too_early or any(later.start <= earlier.end for earlier, later in pairwise(in_order)):
                raise ToolError("Each range must end after it starts, and ranges can't overlap or touch")
        self.availability = availability


@pytest.fixture
def calendar():
    return FakeCalendar()


@pytest.fixture
def toolbox(calendar):
    return CalendarToolbox(calendar, NOW)


STUDIO_SHOOT = {"title": "Studio shoot", "type": "shoot", "date": "2027-01-08", "start": "15:00", "end": "17:00"}
SHOOT = {"title": "Shoot", "type": "shoot", "start": "15:00"}
FRIDAY = {"period": "2027-01-08 to 2027-01-08"}
PLAN = {"title": "Shoot", "type": "shoot", "count": 2, "minutes": 120, "period": "2027-01-08 to 2027-01-31"}


def test_it_adds_an_event_at_the_india_time_with_normal_priority_and_never_shows_a_real_id(calendar, toolbox):
    assert toolbox.run("create_event", STUDIO_SHOOT) == {
        "saved": [{"name": "event-1", "title": "Studio shoot", "when": "friday 2027-01-08, 3:00 PM to 5:00 PM"}],
        "moved": [],
        "clashes": [],
    }
    assert calendar.items[1].starts_at == datetime(2027, 1, 8, 9, 30, tzinfo=UTC)
    assert calendar.items[1].priority == "normal"
    assert calendar.types == ["shoot"]

    schedule = toolbox.run("list_schedule", FRIDAY)
    assert len(schedule) == 2
    assert "real-" not in to_json(schedule)


@pytest.mark.parametrize(
    ("tool", "tool_input", "message"),
    [
        ("create_event", {**STUDIO_SHOOT, "start": "3 PM"}, "Use HH:MM"),
        ("create_event", {**STUDIO_SHOOT, "end": "14:00"}, "end must be after"),
        ("create_event", {**STUDIO_SHOOT, "date": "2027-01-06"}, "It is now 2027-01-07"),
        ("create_event", {**STUDIO_SHOOT, "date": "2027-02-30"}, "date"),
        ("create_event", {**STUDIO_SHOOT, "date": "2027-01-08\n"}, "date"),
        ("create_event", {**SHOOT, "date": "friday", "minutes": "60"}, "minutes"),
        ("find_free_times", {**FRIDAY, "minutes": "60"}, "minutes"),
        ("plan_events", {**PLAN, "count": "2"}, "count"),
        ("plan_events", {**PLAN, "minutes": "120"}, "minutes"),
        ("list_schedule", {"period": "2027-01-04 to 2027-01-06"}, "Those days are over. It is now 2027-01-07"),
        ("move_event", {"name": "real-call-id", "date": "2027-01-09", "start": "10:00"}, "nothing named"),
        ("block_days", {"period": "2027-01-01 to 2027-12-31", "weekdays": []}, "at most 92 days"),
        (
            "set_weekly_hours",
            {"weekdays": ["monday"], "ranges": [{"start": "15:00", "end": "10:00"}]},
            "end after it starts",
        ),
        ("drop_database", {}, "no tool named"),
    ],
)
def test_it_explains_mistakes_to_the_model_and_changes_nothing(calendar, toolbox, tool, tool_input, message):
    availability = calendar.availability
    result = toolbox.run(tool, tool_input)
    assert list(result) == ["error"]
    assert message in result["error"]
    assert calendar.items == [CALL]
    assert calendar.availability == availability


def test_a_mistake_names_the_field_and_has_no_words_from_pydantic_in_front(toolbox):
    assert toolbox.run("create_event", {**STUDIO_SHOOT, "date": "2027-02-30", "start": "3 PM"}) == {
        "error": "Wrong input. date: This date does not exist; start: Use HH:MM, 24-hour, as the creator said it"
    }


def test_it_moves_an_event_and_keeps_its_length_but_not_a_call(toolbox):
    toolbox.run("create_event", STUDIO_SHOOT)
    moved = toolbox.run("move_event", {"name": "event-1", "date": "2027-01-09", "start": "10:00"})["moved"]
    assert [(one["when"], one["before"]) for one in moved] == [
        ("saturday 2027-01-09, 10:00 AM to 12:00 PM", "friday 2027-01-08, 3:00 PM to 5:00 PM")
    ]

    toolbox.run("list_schedule", FRIDAY)
    assert toolbox.run("move_event", {"name": "call-2", "date": "2027-01-09", "start": "10:00"}) == {
        "error": "call-2 is a call, and this tool only works with: event"
    }


def test_it_only_asks_before_cancelling_and_asks_once(calendar, toolbox):
    toolbox.run("list_schedule", FRIDAY)
    toolbox.run("cancel", {"name": "call-1"})
    toolbox.run("cancel", {"name": "call-1"})

    assert calendar.items == [CALL]
    assert toolbox.confirmations == [
        Confirmation("cancel_call", "real-call-id", "Call with Meera Iyer", CALL.starts_at, CALL.ends_at)
    ]


@pytest.mark.parametrize(
    ("kind", "action"), [("event", "delete_event"), ("call", "cancel_call"), ("request", "decline_request")]
)
def test_the_yes_button_does_the_right_thing_for_each_kind(calendar, toolbox, kind, action):
    calendar.items = [replace(CALL, kind=kind)]
    toolbox.run("cancel", {"name": "meera"})
    assert [one.action for one in toolbox.confirmations] == [action]


def test_a_change_lists_every_clash_in_the_calendar(calendar, toolbox):
    calendar.items = [replace(CALL, clash=ItemClash(with_title="Studio shoot", free_slot=None))]
    result = toolbox.run("create_event", STUDIO_SHOOT)
    assert [one["name"] for one in result["saved"]] == ["event-1"]
    assert result["clashes"] == [
        {
            "name": "call-2",
            "title": "Call with Meera Iyer",
            "when": "friday 2027-01-08, 12:00 PM to 12:30 PM",
            "clash": "Clashes with Studio shoot. It has not moved yet. There is no free time to move it to",
        }
    ]


def test_it_plans_several_events_on_different_free_days_spread_over_the_period(calendar, toolbox):
    calendar.free = [
        FreeTime("2027-01-08", "08:00", "21:00"),
        FreeTime("2027-01-08", "18:00", "21:00"),
        FreeTime("2027-01-09", "08:00", "21:00"),
        FreeTime("2027-01-10", "08:00", "21:00"),
        FreeTime("2027-01-11", "08:00", "21:00"),
    ]
    result = toolbox.run("plan_events", PLAN)
    assert (result["asked"], result["added"]) == (2, 2)
    assert [one["when"] for one in result["saved"]] == [
        "friday 2027-01-08, 8:00 AM to 10:00 AM",
        "sunday 2027-01-10, 8:00 AM to 10:00 AM",
    ]
    result = toolbox.run("plan_events", {**PLAN, "type": "blocked", "count": 8})
    assert (result["asked"], result["added"]) == (8, 4)
    assert calendar.types == ["shoot"] * 2 + ["blocked"] * 4


def test_it_blocks_only_the_chosen_weekdays_and_says_what_is_still_booked_on_them(calendar, toolbox):
    result = toolbox.run(
        "block_days", {"period": "2027-01-08 to 2027-01-17", "weekdays": ["friday", "saturday"], "note": " Goa "}
    )
    # The 16th was already a day off.
    assert result["daysOff"] == ["2027-01-08", "2027-01-09", "2027-01-15"]
    assert [one["title"] for one in result["stillBookedOnThoseDays"]] == ["Call with Meera Iyer"]
    trip, *added = calendar.availability.unavailable
    assert trip.id == "trip"
    assert [(off.from_date, off.to_date, off.note) for off in added] == [(day, day, "Goa") for day in result["daysOff"]]
    assert len({off.id for off in added}) == 3


def test_it_clears_the_hours_on_a_weekday_and_leaves_the_others(calendar, toolbox):
    ranges = [{"start": "10:00", "end": "13:00"}]
    changed = toolbox.run("set_weekly_hours", {"weekdays": ["monday"], "ranges": ranges})
    assert changed == {"saved": "every week", "weekdays": ["monday"], "ranges": ranges}
    cleared = toolbox.run("set_weekly_hours", {"weekdays": ["sunday"], "ranges": []})
    assert cleared == {"saved": "every week", "weekdays": ["sunday"], "ranges": "off"}
    assert calendar.availability.weekly[0] == []
    assert calendar.availability.weekly[1] == [TimeRange("10:00", "13:00")]


def test_weekday_means_monday_to_friday(calendar, toolbox):
    toolbox.run("set_weekly_hours", {"weekdays": ["weekday"], "ranges": [{"start": "10:00", "end": "13:00"}]})
    weekly = calendar.availability.weekly
    assert [weekly[day] for day in range(1, 6)] == [[TimeRange("10:00", "13:00")]] * 5
    assert (weekly[0], weekly[6]) == ([TimeRange("10:00", "12:00")], [])


def test_it_shows_at_most_20_free_times(calendar, toolbox):
    calendar.free = [FreeTime("2027-01-08", "08:00", "21:00")] * 21
    assert len(toolbox.run("find_free_times", {**FRIDAY, "minutes": 60})) == 20


def test_a_name_may_have_a_capital(toolbox):
    toolbox.run("create_event", STUDIO_SHOOT)
    assert toolbox.run("cancel", {"name": "Event-1"})["title"] == "Studio shoot"


def test_it_accepts_a_weekday_instead_of_a_date_and_refuses_a_date_that_does_not_exist(toolbox):
    saved = toolbox.run("create_event", {**SHOOT, "date": "friday"})["saved"]
    assert saved[0]["when"] == "friday 2027-01-08, 3:00 PM to 4:00 PM"
    assert "error" in toolbox.run("create_event", {**SHOOT, "date": "2027-02-30"})
    assert "error" in toolbox.run("create_event", {**SHOOT, "date": "someday"})
    assert "did not say which day" in toolbox.run("create_event", {**SHOOT, "date": "unknown"})["error"]
    assert len(toolbox.run("list_schedule", {})) == 2


def test_it_finds_an_event_by_a_part_of_its_title_and_asks_when_more_than_one_matches(toolbox):
    toolbox.run("create_event", {**SHOOT, "title": "Beach shoot", "date": "friday"})
    toolbox.run("create_event", {**SHOOT, "title": "Studio shoot", "date": "friday", "start": "17:00"})

    def move(name):
        return toolbox.run("move_event", {"name": name, "date": "saturday", "start": "10:00"})

    moved = move("beach")["moved"]
    assert [(one["title"], one["when"]) for one in moved] == [
        ("Beach shoot", "saturday 2027-01-09, 10:00 AM to 11:00 AM")
    ]
    assert "More than one matches" in move("shoot")["error"]
    nothing_found = move("dentist")["error"]
    assert "nothing named dentist" in nothing_found
    assert nothing_found.index("Beach shoot") < nothing_found.index("Studio shoot")
    assert toolbox.run("cancel", {"name": "meera"})["title"] == "Call with Meera Iyer"
    assert "error" in toolbox.run("list_schedule", {"period": "2027-01-09 to 2027-01-08"})


def test_it_knows_which_days_a_weekend_has(toolbox):
    result = toolbox.run("block_days", {"period": "next week", "weekdays": ["weekend"]})
    assert result["daysOff"] == ["2027-01-17"]  # the 16th is off already


def ask(calendar, message: str) -> CalendarToolbox:
    return CalendarToolbox(calendar, NOW, CreatorRequest(message, is_follow_up=False))


def test_it_keeps_to_what_the_creator_said_about_days_and_length(calendar):
    toolbox = ask(calendar, "Book a shoot tomorrow at 3 PM for 2 hours")
    saved = toolbox.run("create_event", {**SHOOT, "date": "tomorrow", "minutes": 120})["saved"]
    assert saved[0]["when"] == "friday 2027-01-08, 3:00 PM to 5:00 PM"
    assert "error" in ask(calendar, "Add a shoot at 3 PM").run("create_event", {**SHOOT, "date": "today"})

    # With the date unknown, a move stays on the same day.
    toolbox = ask(calendar, "Move my shoot to 6 PM")
    moved = toolbox.run("move_event", {"name": "shoot", "date": "unknown", "start": "18:00"})["moved"]
    assert moved[0]["when"] == "friday 2027-01-08, 6:00 PM to 8:00 PM"


def test_it_blocks_no_other_days_than_the_creator_named(calendar):
    # Without the weekdays, this would block the whole month.
    toolbox = ask(calendar, "Keep weekends free in February")
    assert "error" in toolbox.run("block_days", {"period": "february", "weekdays": []})
    # And this would block only the weekend in it.
    toolbox = ask(calendar, "Take 1 February to 5 February off")
    trip = "2027-02-01 to 2027-02-05"
    assert "error" in toolbox.run("block_days", {"period": trip, "weekdays": ["weekend"]})
    assert len(toolbox.run("block_days", {"period": trip, "weekdays": []})["daysOff"]) == 5


def test_a_weekday_without_a_period_means_every_week(calendar):
    toolbox = ask(calendar, "I am off on Sundays")
    result = toolbox.run("block_days", {"period": "unknown", "weekdays": ["sunday"]})
    assert result["saved"] == "every week"
    assert calendar.availability.weekly[0] == []


def test_small_words_in_a_name_do_not_matter(toolbox):
    assert toolbox.run("cancel", {"name": "my call with Meera"})["title"] == "Call with Meera Iyer"


def test_the_model_reads_the_same_text_as_before(calendar, toolbox):
    """These texts were written by the old code."""
    slot = TimeSlot(datetime(2027, 1, 9, 3, 30, tzinfo=UTC), datetime(2027, 1, 9, 4, 0, tzinfo=UTC))
    clash = ItemClash(with_title="Shoot at ₹500", free_slot=slot)
    calendar.items = [replace(CALL, priority="high", clash=clash)]
    assert to_json(toolbox.run("list_schedule", {})) == (
        '[{"name":"call-1","title":"Call with Meera Iyer","when":"friday 2027-01-08, 12:00 PM to 12:30 PM",'
        '"priority":"high","clash":"Clashes with Shoot at ₹500. It has not moved yet. If the creator changes nothing '
        'in 30 minutes, it moves to saturday 2027-01-09, 9:00 AM to 9:30 AM"}]'
    )
    assert to_json(toolbox.run("get_availability", {})) == (
        '{"weeklyHours":{"sunday":[{"start":"10:00","end":"12:00"}],"monday":[],"tuesday":[],"wednesday":[],'
        '"thursday":[],"friday":[],"saturday":[]},'
        '"daysOff":[{"from":"2027-01-16","to":"2027-01-16","note":"Travelling"}]}'
    )
    calendar.free = [FreeTime("2027-01-08", "08:00", "21:00")]
    assert to_json(toolbox.run("find_free_times", {"period": "friday", "minutes": 60})) == (
        '[{"weekday":"friday","date":"2027-01-08","start":"08:00","end":"21:00"}]'
    )


def test_a_long_schedule_is_cut_off(calendar, toolbox):
    calendar.items = [replace(CALL, id=str(number)) for number in range(33)]
    schedule = toolbox.run("list_schedule", {})
    assert len(schedule) == 31
    assert schedule[-1] == "3 more. Use a shorter period to see them"
