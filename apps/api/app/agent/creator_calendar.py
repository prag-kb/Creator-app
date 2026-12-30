"""Joins the two sides: the agent's tools (in ai) and the saved calendar (in app)."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from pydantic import ValidationError

from ai.agent import creator_calendar as agent_shapes
from ai.agent.ist_time import dates_between
from ai.agent.tool import ToolError
from app.agent.undo_service import record_change
from app.availability.defaults import build_default_availability
from app.availability.repository import find_availability, save_availability
from app.availability.schemas import Availability, UnavailableDays
from app.bookings.schemas import UpcomingCall
from app.bookings.service import get_overview
from app.errors import AppError
from app.events.schemas import CalendarEvent, Clash, EventInput
from app.events.setup import events_service
from app.ist_time import ist_date_string, ist_time_string

WRONG_HOURS = "Each range must end after it starts, and ranges can't overlap or touch"


class RealCalendar:
    """The calendar of one creator, for the agent's tools. It has the functions of ai's CreatorCalendar.

    The user id comes from the session, never from the model.
    Every change is recorded under the request id, so one Undo reverses the whole request.
    """

    def __init__(self, user_id: str, request_id: str):
        self.user_id = user_id
        self.request_id = request_id

    def get_schedule(self) -> list[agent_shapes.ScheduleItem]:
        bookings = get_overview(self.user_id)
        events = events_service.get_overview(self.user_id)
        items = [
            *[event_item(event) for event in events.events],
            *[call_item(call, "call", f"Call with {call.person.name}") for call in bookings.upcoming],
            *[call_item(call, "request", f"Request from {call.person.name}") for call in bookings.requests],
        ]
        clashes = {clash.id: item_clash(clash) for clash in events.clashes}
        for item in items:
            item.clash = clashes.get(item.id)
        return sorted(items, key=lambda item: item.starts_at)

    def add_event(
        self,
        title: str,
        type: agent_shapes.EventType,
        priority: agent_shapes.Priority,
        starts_at: datetime,
        ends_at: datetime,
    ) -> None:
        event = make_event_input(title, type, priority, starts_at, ends_at)
        self.change(lambda: events_service.add(self.user_id, event))

    def move_event(self, id: str, starts_at: datetime, ends_at: datetime) -> None:
        events = events_service.get_overview(self.user_id).events
        event = next((one for one in events if one.id == id), None)
        if event is None:
            raise ToolError("This event is gone")
        moved = make_event_input(event.title, event.type, event.priority, starts_at, ends_at)
        self.change(lambda: events_service.update(self.user_id, id, moved))

    def find_free_times(self, from_date: str, to_date: str, minutes: int) -> list[agent_shapes.FreeTime]:
        slots = events_service.find_free(self.user_id, dates_between(from_date, to_date), minutes)
        return [
            agent_shapes.FreeTime(
                date=ist_date_string(slot.starts_at),
                start=ist_time_string(slot.starts_at),
                end=ist_time_string(slot.ends_at),
            )
            for slot in slots
        ]

    def get_availability(self) -> agent_shapes.Availability:
        saved = self.saved_availability()
        return agent_shapes.Availability(
            weekly={
                day: [agent_shapes.TimeRange(one.start, one.end) for one in ranges]
                for day, ranges in saved.weekly.items()
            },
            unavailable=[agent_shapes.DaysOff(days.id, days.from_, days.to, days.note) for days in saved.unavailable],
        )

    def save_availability(self, availability: agent_shapes.Availability) -> None:
        saved = self.saved_availability()
        days_off = [
            UnavailableDays(id=days.id, from_=days.from_date, to=days.to_date, note=days.note)
            for days in availability.unavailable
        ]
        weekly = {
            day: [{"start": one.start, "end": one.end} for one in ranges] for day, ranges in availability.weekly.items()
        }
        try:
            # A new object, because Pydantic only checks the hours when an object is made.
            # The agent doesn't know the time zone and the rules, so they stay as they are.
            changed = Availability(time_zone=saved.time_zone, weekly=weekly, unavailable=days_off, rules=saved.rules)
        except ValidationError as error:
            raise ToolError(WRONG_HOURS) from error
        self.change(lambda: save_availability(self.user_id, changed))

    def saved_availability(self) -> Availability:
        return find_availability(self.user_id) or build_default_availability(datetime.now(UTC))

    def change(self, make_change: Callable[[], object]) -> None:
        """Makes a change that Undo can reverse. The model can correct a refused one, such as an event in the past.
        Anything else is a real error."""
        try:
            record_change(self.user_id, self.request_id, make_change)
        except AppError as error:
            raise ToolError(error.message) from error


def make_event_input(
    title: str, type: agent_shapes.EventType, priority: agent_shapes.Priority, starts_at: datetime, ends_at: datetime
) -> EventInput:
    """Runs the checks of the website's form. The tools did most of them already, but not the one for the year."""
    try:
        return EventInput(title=title, type=type, priority=priority, starts_at=starts_at, ends_at=ends_at)
    except ValidationError as error:
        raise ToolError(error.errors()[0]["msg"].removeprefix("Value error, ")) from error


def event_item(event: CalendarEvent) -> agent_shapes.ScheduleItem:
    return agent_shapes.ScheduleItem(event.id, "event", event.title, event.starts_at, event.ends_at, event.priority)


def call_item(call: UpcomingCall, kind: agent_shapes.ItemKind, title: str) -> agent_shapes.ScheduleItem:
    ends_at = call.starts_at + timedelta(minutes=call.duration_min)
    return agent_shapes.ScheduleItem(call.id, kind, title, call.starts_at, ends_at, call.priority)


def item_clash(clash: Clash) -> agent_shapes.ItemClash:
    slot = clash.free_slot
    return agent_shapes.ItemClash(
        clash.with_title, agent_shapes.TimeSlot(slot.starts_at, slot.ends_at) if slot else None
    )
