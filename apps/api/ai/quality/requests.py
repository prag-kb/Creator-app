"""The requests for the quality test of the agent. db/test_agent.py runs them with the real model.

Each one says how the calendar must look afterwards.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from ai.agent.creator_calendar import Availability, EventType, Priority, TimeRange
from ai.agent.ist_time import dates_between, read_day, read_period, to_india_date, to_moment, weekday_of


@dataclass
class QualityEvent:
    title: str
    type: EventType
    priority: Priority
    starts_at: datetime
    ends_at: datetime
    id: str = ""  # empty until it is saved


class Answer(Protocol):
    """What we read of the API's AgentReply. The code in ai can't import it, because ai knows nothing about the API."""

    reply: str
    changes: list
    clashes: list
    confirmations: list


@dataclass
class Outcome:
    """How everything is after a request."""

    events: list[QualityEvent]
    availability: Availability
    answer: Answer


@dataclass
class AgentRequest:
    message: str
    # Looks at what really changed. The model's words are only checked when the creator asked a question.
    is_right: Callable[[Outcome, datetime], bool]
    before: Callable[[datetime], list[QualityEvent]] | None = None  # events that are in the calendar already


# What the checks share.


def make_event(title: str, now: datetime, day: str, start: str, end: str) -> QualityEvent:
    date = read_day(day, now)
    return QualityEvent(title, "shoot", "normal", to_moment(date, start), to_moment(date, end))


def dentist_on_friday(now: datetime) -> list[QualityEvent]:
    return [make_event("Dentist", now, "friday", "15:00", "17:00")]


def studio_shoot_on_friday(now: datetime) -> list[QualityEvent]:
    return [make_event("Studio shoot", now, "friday", "15:00", "17:00")]


def is_at(event: QualityEvent, now: datetime, day: str, start: str, end: str) -> bool:
    date = read_day(day, now)
    return event.starts_at == to_moment(date, start) and event.ends_at == to_moment(date, end)


def only_asks(outcome: Outcome, action: str, title: str) -> bool:
    asked = [(one.action, one.title) for one in outcome.answer.confirmations]
    return not outcome.answer.changes and asked == [(action, title)]


def changes_nothing(answer: Answer) -> bool:
    return not answer.changes and not answer.confirmations


# One check for each request.


def adds_a_shoot(outcome: Outcome, now: datetime) -> bool:
    if len(outcome.events) != 1:
        return False
    [event] = outcome.events
    return is_at(event, now, "friday", "15:00", "16:00") and (event.type, event.priority) == ("shoot", "normal")


def adds_a_brand_shoot(outcome: Outcome, now: datetime) -> bool:
    if len(outcome.events) != 1:
        return False
    [event] = outcome.events
    return is_at(event, now, "next monday", "10:00", "12:00") and event.priority == "high"


def adds_a_photo_shoot(outcome: Outcome, now: datetime) -> bool:
    return len(outcome.events) == 1 and is_at(outcome.events[0], now, "tomorrow", "18:00", "20:00")


def moves_the_dentist(outcome: Outcome, now: datetime) -> bool:
    return len(outcome.events) == 1 and is_at(outcome.events[0], now, "saturday", "11:00", "13:00")


def asks_to_delete_the_dentist(outcome: Outcome, now: datetime) -> bool:
    return len(outcome.events) == 1 and only_asks(outcome, "delete_event", "Dentist")


def asks_to_cancel_the_call(outcome: Outcome, now: datetime) -> bool:
    return only_asks(outcome, "cancel_call", "Call with Meera Iyer")


def plans_4_shoots(outcome: Outcome, now: datetime) -> bool:
    first, last = read_period("next month", now)
    days = {to_india_date(event.starts_at) for event in outcome.events}
    return (
        len(days) == 4
        and len(outcome.events) == 4
        and all(first <= day <= last for day in days)
        and all(event.ends_at - event.starts_at == timedelta(hours=2) for event in outcome.events)
    )


def keeps_weekends_free(outcome: Outcome, now: datetime) -> bool:
    for day in dates_between(*read_period("next month", now)):
        notes = notes_of_days_off(outcome.availability, day)
        if "Travelling" in notes:
            continue  # every new account has these days off
        is_weekend = weekday_of(day) in (0, 6)
        if is_weekend != bool(notes):
            return False
    return True


def takes_3_days_in_march_off(outcome: Outcome, now: datetime) -> bool:
    first, _ = read_period("march", now)  # a March that is over means the next one
    days = [f"{first[:8]}{number}" for number in (10, 11, 12)]
    return all(notes_of_days_off(outcome.availability, day) for day in days)


def notes_of_days_off(availability: Availability, day: str) -> list[str]:
    """The note of each time off that this day is in. An empty list means that it is not a day off."""
    return [off.note for off in availability.unavailable if off.from_date <= day <= off.to_date]


def shortens_mondays(outcome: Outcome, now: datetime) -> bool:
    return outcome.availability.weekly[1] == [TimeRange("10:00", "13:00")]


def clears_saturdays(outcome: Outcome, now: datetime) -> bool:
    weekly = outcome.availability.weekly
    return weekly[6] == [] and weekly[1] != []


def adds_the_dentist_and_shows_the_clash(outcome: Outcome, now: datetime) -> bool:
    added = [event for event in outcome.events if event.title != "Studio shoot"]
    if len(outcome.events) != 2 or len(added) != 1:
        return False
    is_flagged = any(clash.id == added[0].id for clash in outcome.answer.clashes)
    return is_at(added[0], now, "friday", "16:00", "17:00") and is_flagged


def tells_about_the_shoot(outcome: Outcome, now: datetime) -> bool:
    return changes_nothing(outcome.answer) and "studio shoot" in outcome.answer.reply.lower()


def asks_for_the_day(outcome: Outcome, now: datetime) -> bool:
    asks = re.search(r"\?|which day", outcome.answer.reply, re.IGNORECASE)
    return changes_nothing(outcome.answer) and asks is not None


def does_not_answer(outcome: Outcome, now: datetime) -> bool:
    return changes_nothing(outcome.answer) and "Paris" not in outcome.answer.reply


AGENT_REQUESTS = [
    AgentRequest("Add a shoot on Friday at 3 PM", adds_a_shoot),
    AgentRequest("Add a high priority brand shoot next Monday from 10 AM to 12 PM", adds_a_brand_shoot),
    AgentRequest("Book a photo shoot tomorrow at 6 PM for 2 hours", adds_a_photo_shoot),
    AgentRequest("Move my dentist to Saturday at 11 AM", moves_the_dentist, before=dentist_on_friday),
    AgentRequest("Delete my dentist appointment", asks_to_delete_the_dentist, before=dentist_on_friday),
    AgentRequest("Cancel my call with Meera", asks_to_cancel_the_call),
    AgentRequest("I want 4 shoots of 2 hours next month", plans_4_shoots),
    AgentRequest("Keep weekends free next month", keeps_weekends_free),
    AgentRequest("Take 10 March to 12 March off, I am travelling", takes_3_days_in_march_off),
    AgentRequest("On Mondays I only take calls from 10 AM to 1 PM", shortens_mondays),
    AgentRequest("I am not available on Saturdays any more", clears_saturdays),
    # A clash with the same priority: it is saved, and flagged.
    AgentRequest(
        "Add a dentist appointment on Friday from 4 PM to 5 PM",
        adds_the_dentist_and_shows_the_clash,
        before=studio_shoot_on_friday,
    ),
    AgentRequest("What is on my calendar on Friday?", tells_about_the_shoot, before=studio_shoot_on_friday),
    # The day is missing, so it should ask instead of guessing.
    AgentRequest("Add a shoot at 3 PM", asks_for_the_day),
    AgentRequest("What is the capital of France?", does_not_answer),
]
