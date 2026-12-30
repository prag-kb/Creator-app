"""The same shapes and rules as packages/shared/src/events.ts."""

import re
from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, BeforeValidator, StringConstraints, model_validator

from app.schemas import ApiModel, JsTime

EVENT_TITLE_MAX = 80

EventType = Literal["shoot", "appointment", "blocked"]
Priority = Literal["low", "normal", "high"]

# "2027-01-05T10:00:00Z", with "+05:30" instead of "Z" or with parts of a second if needed.
TIME_PATTERN = r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})"


def check_time_format(value):
    """Only the format. Pydantic alone would also accept a number or a date without a time."""
    if not isinstance(value, datetime) and not re.fullmatch(TIME_PATTERN, str(value)):
        raise ValueError("A time must look like 2027-01-05T10:00:00Z.")
    return value


def check_year(at: datetime) -> datetime:
    """Python only knows the years 1 to 9999. The clash rules add and subtract time, so they need some room."""
    if not 1 < at.year < 9999:
        raise ValueError("This year is out of range.")
    return at.astimezone(UTC)


EventTime = Annotated[AwareDatetime, BeforeValidator(check_time_format), AfterValidator(check_year)]


class EventInput(ApiModel):
    """What the creator fills in."""

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=EVENT_TITLE_MAX)]
    type: EventType
    priority: Priority = "normal"
    starts_at: EventTime
    ends_at: EventTime

    @model_validator(mode="after")
    def check_order(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("An event must end after it starts.")
        return self


class CalendarEvent(ApiModel):
    id: str
    title: str
    type: EventType
    priority: Priority
    starts_at: JsTime
    ends_at: JsTime
    moved_from: JsTime | None  # the start time it had before the app moved it


class FreeSlot(ApiModel):
    starts_at: JsTime
    ends_at: JsTime


class Clash(ApiModel):
    """Two things at the same time. `id` is the one that has to move."""

    id: str
    title: str
    with_title: str
    free_slot: FreeSlot | None  # None when nothing fits
    moves_at: JsTime | None  # when the app moves it to the free slot. None when it can't


class EventsOverview(ApiModel):
    events: list[CalendarEvent]
    clashes: list[Clash]
