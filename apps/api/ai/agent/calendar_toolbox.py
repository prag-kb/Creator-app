from collections.abc import Callable
from dataclasses import asdict, dataclass, replace
from datetime import UTC, datetime, timedelta
from typing import Any, Literal
from uuid import uuid4

from ai.agent.creator_calendar import CreatorCalendar, DaysOff, TimeRange
from ai.agent.creator_words import CreatorRequest, WordPatterns, patterns_for
from ai.agent.ist_time import (
    WEEKDAYS,
    count_days,
    dates_between,
    describe_time,
    read_day,
    read_period,
    to_india_date,
    to_moment,
    weekday_of,
)
from ai.agent.schedule_names import MAX_LISTED, ScheduleNames
from ai.agent.tool import Tool, ToolError
from ai.agent.tool_inputs import make_tool_inputs

MAX_DAYS = 92
MAX_FREE_TIMES = 20
CANCEL_ACTIONS = {"event": "delete_event", "call": "cancel_call", "request": "decline_request"}


@dataclass
class Confirmation:
    """Something that affects another person or can't be undone. Only the creator's Yes button does it."""

    action: Literal["delete_event", "cancel_call", "decline_request"]
    id: str
    title: str
    starts_at: datetime
    ends_at: datetime


class CalendarToolbox:
    """The agent's tools for one request. Make a new one for each request.

    make_tools lists what the model can choose. Below it, each tool has a function with the same name.
    A new tool needs three things: its input shape in tool_inputs.py, a Tool in make_tools, and that function.
    """

    def __init__(self, calendar: CreatorCalendar, now: datetime | None = None, request: CreatorRequest | None = None):
        self.calendar = calendar
        self.now = now or datetime.now(UTC)
        self.names = ScheduleNames()
        self.confirmations: list[Confirmation] = []  # what the creator still has to say Yes to
        self.tools = self.make_tools(patterns_for(request))

    def run(self, name: str, tool_input: dict) -> Any:
        """Runs a tool the model asked for. The model sees its own mistakes, so it can correct them."""
        for tool in self.tools:
            if tool.name == name:
                try:
                    return tool.run(tool_input)
                except ToolError as error:
                    return {"error": str(error)}
        return {"error": f"There is no tool named {name}"}

    def make_tools(self, patterns: WordPatterns) -> list[Tool]:
        """The model copies the creator's words, such as "friday" or "next month", and our code works out the dates.
        Small models get dates wrong."""
        inputs = make_tool_inputs(patterns)
        return [
            Tool(
                name="list_schedule",
                description=(
                    "Lists events, booked calls and unanswered call requests, with any clashes. "
                    "Leave out the period to see everything coming up."
                ),
                input_type=inputs["list_schedule"],
                action=self.list_schedule,
            ),
            Tool(
                name="get_availability",
                description="Shows the weekly hours for calls and the days off.",
                input_type=inputs["get_availability"],
                action=self.get_availability,
            ),
            Tool(
                name="find_free_times",
                description=(
                    "Only for questions such as: when am I free? "
                    "Lists free times for an event of this length. It adds nothing."
                ),
                input_type=inputs["find_free_times"],
                action=self.find_free_times,
            ),
            Tool(
                name="create_event",
                description=(
                    "Adds one shoot, appointment or blocked time. "
                    "Give the end or the minutes. Without them, it lasts one hour."
                ),
                input_type=inputs["create_event"],
                action=self.create_event,
            ),
            Tool(
                name="plan_events",
                description=(
                    "Finds free days in a period and adds several events on them. "
                    "Use it for goals such as: I want 8 shoots this month."
                ),
                input_type=inputs["plan_events"],
                action=self.plan_events,
            ),
            Tool(
                name="move_event",
                description=(
                    "Moves an event to another time and keeps its length. It can't move calls. "
                    "With the date unknown, it stays on the same day."
                ),
                input_type=inputs["move_event"],
                action=self.move_event,
            ),
            Tool(
                name="block_days",
                description=(
                    "Takes whole days off, so nobody can book calls. weekdays are the days to take off in that period, "
                    "such as weekend. An empty list means every day."
                ),
                input_type=inputs["block_days"],
                action=self.block_days,
            ),
            Tool(
                name="set_weekly_hours",
                description=(
                    "Sets the hours for calls on some weekdays, every week. "
                    "No ranges means the creator is off on those weekdays."
                ),
                input_type=inputs["set_weekly_hours"],
                action=self.set_weekly_hours,
            ),
            Tool(
                name="cancel",
                description=(
                    "Deletes an event, cancels a call or declines a request. "
                    "The creator must press Yes first, so nothing changes yet."
                ),
                input_type=inputs["cancel"],
                action=self.cancel,
            ),
        ]

    # The tools. Each one gets the fields of its input, and what it returns is shown to the model.

    def list_schedule(self, period: str | None) -> list:
        if period and period != "unknown":
            first, last = self.read_dates(period)
            schedule = self.calendar.get_schedule()
            items = [item for item in schedule if first <= to_india_date(item.starts_at) <= last]
        else:
            items = self.calendar.get_schedule()
        listed = self.names.describe_all(items[:MAX_LISTED])
        more = len(items) - len(listed)
        return [*listed, f"{more} more. Use a shorter period to see them"] if more else listed

    def get_availability(self) -> dict:
        availability = self.calendar.get_availability()
        return {
            "weeklyHours": {name: as_dicts(availability.weekly[day]) for day, name in enumerate(WEEKDAYS)},
            "daysOff": [
                {"from": off.from_date, "to": off.to_date, "note": off.note} for off in availability.unavailable
            ],
        }

    def find_free_times(self, period: str, minutes: int) -> list[dict]:
        first, last = self.read_dates(period)
        free = self.calendar.find_free_times(first, last, minutes)
        return [{"weekday": WEEKDAYS[weekday_of(slot.date)], **asdict(slot)} for slot in free[:MAX_FREE_TIMES]]

    def create_event(
        self, title: str, type: str, priority: str, date: str, start: str, end: str | None, minutes: int | None
    ) -> dict:
        day = self.read_date(date)
        if end and end <= start:
            raise ToolError("The end must be after the start")
        starts_at = to_moment(day, start)
        self.check_future(starts_at)
        ends_at = to_moment(day, end) if end else starts_at + timedelta(minutes=minutes or 60)
        return self.change(lambda: self.calendar.add_event(title, type, priority, starts_at, ends_at))

    def plan_events(self, title: str, type: str, priority: str, count: int, minutes: int, period: str) -> dict:
        first, last = self.read_dates(period)
        first_time_of_day = {}
        for free in self.calendar.find_free_times(first, last, minutes):
            first_time_of_day.setdefault(free.date, free.start)
        chosen = spread_out(list(first_time_of_day.items()), count)

        def add_all():
            for day, start in chosen:
                starts_at = to_moment(day, start)
                self.calendar.add_event(title, type, priority, starts_at, starts_at + timedelta(minutes=minutes))

        return {"asked": count, "added": len(chosen), **self.change(add_all)}

    def move_event(self, name: str, date: str, start: str) -> dict:
        event = self.names.find(name, ["event"], self.calendar.get_schedule())
        day = to_india_date(event.starts_at) if date == "unknown" else self.read_date(date)
        starts_at = to_moment(day, start)
        self.check_future(starts_at)
        ends_at = starts_at + (event.ends_at - event.starts_at)
        return self.change(lambda: self.calendar.move_event(event.id, starts_at, ends_at))

    def block_days(self, period: str, weekdays: list[str], note: str) -> dict:
        # "I am off on Sundays" names no period, so it means every week.
        if period == "unknown" and weekdays:
            return self.set_weekly_hours(weekdays, [])

        first, last = self.read_dates(period)
        availability = self.calendar.get_availability()
        already_off = availability.unavailable
        chosen_weekdays = to_weekdays(weekdays) or WEEKDAYS
        days = [
            day
            for day in dates_between(first, last)
            if WEEKDAYS[weekday_of(day)] in chosen_weekdays
            and not any(off.from_date <= day <= off.to_date for off in already_off)
        ]
        added = [DaysOff(id=str(uuid4()), from_date=day, to_date=day, note=note) for day in days]
        self.calendar.save_availability(replace(availability, unavailable=[*already_off, *added]))

        still_booked = [item for item in self.calendar.get_schedule() if to_india_date(item.starts_at) in days]
        return {"daysOff": days, "stillBookedOnThoseDays": self.names.describe_all(still_booked)}

    def set_weekly_hours(self, weekdays: list[str], ranges: list) -> dict:
        hours = [TimeRange(one.start, one.end) for one in ranges]
        availability = self.calendar.get_availability()
        changed = {WEEKDAYS.index(name): hours for name in to_weekdays(weekdays)}
        # The calendar refuses ranges that overlap or end too early.
        self.calendar.save_availability(replace(availability, weekly={**availability.weekly, **changed}))
        return {"saved": "every week", "weekdays": weekdays, "ranges": as_dicts(hours) or "off"}

    def cancel(self, name: str) -> dict:
        item = self.names.find(name, ["event", "call", "request"], self.calendar.get_schedule())
        if all(one.id != item.id for one in self.confirmations):
            action = CANCEL_ACTIONS[item.kind]
            self.confirmations.append(Confirmation(action, item.id, item.title, item.starts_at, item.ends_at))
        return {"status": "Not done yet. Tell the creator to press Yes below to do it.", "title": item.title}

    # What the tools share.

    def change(self, make_change: Callable[[], None]) -> dict:
        """Makes a change, then reports what is different, because the clash rules can move other things too."""
        before = {item.id: item for item in self.calendar.get_schedule()}
        make_change()
        after = self.calendar.get_schedule()

        added = [item for item in after if item.id not in before]
        moved = [item for item in after if item.id in before and item.starts_at != before[item.id].starts_at]
        return {
            "saved": self.names.describe_all(added),
            "moved": [
                {
                    **self.names.describe(item),
                    "before": describe_time(before[item.id].starts_at, before[item.id].ends_at),
                }
                for item in moved
            ],
            "clashes": self.names.describe_all([item for item in after if item.clash]),
        }

    def read_date(self, word: str) -> str:
        if word == "unknown":
            raise ToolError("The creator did not say which day. Use answer to ask for it")
        return read_day(word, self.now)

    def read_dates(self, words: str) -> tuple[str, str]:
        if words == "unknown":
            raise ToolError("The creator did not say which period. Use answer to ask for it")
        first, last = read_period(words, self.now)
        today = to_india_date(self.now)
        if last < first:
            raise ToolError("The last date must not be before the first")
        if last < today:
            raise ToolError(f"Those days are over. It is now {today}")
        if count_days(first, last) > MAX_DAYS:
            raise ToolError(f"Use at most {MAX_DAYS} days at a time")
        return first, last

    def check_future(self, starts_at: datetime) -> None:
        if starts_at <= self.now:
            raise ToolError(f"That time has passed. It is now {to_india_date(self.now)}")


def as_dicts(ranges: list[TimeRange]) -> list[dict]:
    return [asdict(one) for one in ranges]


def to_weekdays(words: list[str]) -> list[str]:
    """ "weekend" stands for two days, and "weekday" for five."""
    names = []
    for word in words:
        if word == "weekend":
            names += ["saturday", "sunday"]
        elif word == "weekday":
            names += WEEKDAYS[1:6]
        else:
            names.append(word)
    return names


def spread_out(items: list, count: int) -> list:
    """Picks some items at even distances, so 4 shoots in a month are not on 4 days in a row."""
    if len(items) <= count:
        return items
    return [items[number * len(items) // count] for number in range(count)]
