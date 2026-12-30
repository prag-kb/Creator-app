"""The input shape of each tool. The model must keep to these shapes, and our code checks that it did."""

import re
from datetime import date
from typing import Annotated, Any

from pydantic import AfterValidator, BaseModel, Field, StrictInt, StringConstraints
from pydantic_core import PydanticCustomError

from ai.agent.creator_calendar import EventType, Priority
from ai.agent.creator_words import WordPatterns

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)]
Minutes = Annotated[StrictInt, Field(ge=15, le=780)]
ChosenPriority = Annotated[Priority, Field(description="normal, unless the creator says how important it is")]
ItemName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1),
    Field(description='its title, such as "dentist", or its name from list_schedule'),
]


def make_tool_inputs(patterns: WordPatterns) -> dict[str, type[BaseModel]]:
    """The input shape for each tool name.

    The shapes are made again for each request, because the patterns depend on what the creator wrote.
    """
    Time = words_like(patterns.time, "HH:MM", hint="Use HH:MM, 24-hour, as the creator said it")
    Day = words_like(patterns.day, "DAY")
    Period = words_like(patterns.period, "PERIOD")
    Weekday = words_like(patterns.weekday, "WEEKDAY")

    # The weekdays are given exactly when the creator named some. Without them, "weekends in May" would block all of May.
    fewest_weekdays = 1 if patterns.names_weekdays else 0
    most_weekdays = 0 if patterns.names_weekdays is False else 7  # None means that we don't know

    class ListScheduleInput(BaseModel):
        period: Period | None = None

    class GetAvailabilityInput(BaseModel):
        pass

    class FindFreeTimesInput(BaseModel):
        period: Period
        minutes: Minutes

    class CreateEventInput(BaseModel):
        title: Title
        type: EventType
        priority: ChosenPriority = "normal"
        date: Day
        start: Time
        end: Time | None = None
        minutes: Minutes | None = None

    class PlanEventsInput(BaseModel):
        title: Title
        type: EventType
        priority: ChosenPriority = "normal"
        count: StrictInt = Field(ge=1, le=20)
        minutes: Minutes
        period: Period

    class MoveEventInput(BaseModel):
        name: ItemName
        date: Day
        start: Time

    class BlockDaysInput(BaseModel):
        period: Period
        weekdays: list[Weekday] = Field(min_length=fewest_weekdays, max_length=most_weekdays)
        note: Note = ""

    class HoursInput(BaseModel):
        start: Time
        end: Time

    class SetWeeklyHoursInput(BaseModel):
        weekdays: list[Weekday] = Field(min_length=1)
        ranges: list[HoursInput] = Field(max_length=5)

    class CancelInput(BaseModel):
        name: ItemName

    return {
        "list_schedule": ListScheduleInput,
        "get_availability": GetAvailabilityInput,
        "find_free_times": FindFreeTimesInput,
        "create_event": CreateEventInput,
        "plan_events": PlanEventsInput,
        "move_event": MoveEventInput,
        "block_days": BlockDaysInput,
        "set_weekly_hours": SetWeeklyHoursInput,
        "cancel": CancelInput,
    }


def words_like(pattern: str, description: str, hint: str | None = None) -> Any:
    """A text that fits the pattern. The model gets the pattern in the schema, and the hint when it did not fit."""
    message = hint or f"Invalid string: must match pattern /{pattern}/"

    def check(words: str) -> str:
        # A PydanticCustomError, because Pydantic puts "Value error, " before the message of a ValueError.
        if not re.fullmatch(pattern, words):
            raise PydanticCustomError("wrong_words", message)
        if not has_real_dates(words):
            raise PydanticCustomError("no_such_date", "This date does not exist")
        return words

    # The pattern is only for the schema here. Field(pattern=...) would check it too, but with Pydantic's own message.
    in_schema = Field(description=description, json_schema_extra={"pattern": pattern})
    return Annotated[str, in_schema, AfterValidator(check)]


def has_real_dates(words: str) -> bool:
    """False for a date such as 2027-02-30."""
    try:
        for day in re.findall("[0-9]{4}-[0-9]{2}-[0-9]{2}", words):
            date.fromisoformat(day)
    except ValueError:
        return False
    return True
