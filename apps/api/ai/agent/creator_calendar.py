"""What the agent may do with a calendar, and the shapes it uses. The API passes in a real calendar."""

from dataclasses import dataclass
from datetime import datetime
from typing import Literal, Protocol

EventType = Literal["shoot", "appointment", "blocked"]
Priority = Literal["low", "normal", "high"]
ItemKind = Literal["event", "call", "request"]  # a request is a call the creator has not answered yet


@dataclass
class TimeSlot:
    starts_at: datetime
    ends_at: datetime


@dataclass
class ItemClash:
    with_title: str
    free_slot: TimeSlot | None  # None when there is no free time to move to


@dataclass
class ScheduleItem:
    id: str
    kind: ItemKind
    title: str
    starts_at: datetime
    ends_at: datetime
    priority: Priority
    clash: ItemClash | None = None  # set when this item has to move because it is at the same time as another one


@dataclass
class FreeTime:
    """Such as 2027-01-08, from 08:00 to 21:00, in India time."""

    date: str
    start: str
    end: str


@dataclass
class TimeRange:
    start: str
    end: str


@dataclass
class DaysOff:
    id: str
    from_date: str
    to_date: str  # this day is off too
    note: str


@dataclass
class Availability:
    """The parts of the creator's availability that the agent can see and change."""

    weekly: dict[int, list[TimeRange]]  # 0 is Sunday. An empty list means that the creator is off.
    unavailable: list[DaysOff]


class CreatorCalendar(Protocol):
    """The calendar of the signed-in creator.

    No function takes a user id, so the model can't reach another account.
    Each one may raise a ToolError with a message that helps the model to correct its step.
    """

    def get_schedule(self) -> list[ScheduleItem]: ...

    def add_event(
        self, title: str, type: EventType, priority: Priority, starts_at: datetime, ends_at: datetime
    ) -> None: ...

    def move_event(self, id: str, starts_at: datetime, ends_at: datetime) -> None: ...

    def find_free_times(self, from_date: str, to_date: str, minutes: int) -> list[FreeTime]:
        """Free stretches of at least this many minutes, in date order."""

    def get_availability(self) -> Availability: ...

    def save_availability(self, availability: Availability) -> None:
        """Refuses hours that are wrong with
        ToolError("Each range must end after it starts, and ranges can't overlap or touch")."""
