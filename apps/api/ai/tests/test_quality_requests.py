"""If the checks of the quality test were too easy, a bad model would get a good score."""

from dataclasses import dataclass, field, replace
from datetime import UTC, datetime

from ai.agent.calendar_toolbox import Confirmation
from ai.agent.creator_calendar import Availability, DaysOff, TimeRange
from ai.quality.requests import AGENT_REQUESTS, Outcome, QualityEvent

NOW = datetime(2026, 12, 28, 10, tzinfo=UTC)  # a Monday
SHOOT = QualityEvent(
    id="1",
    title="Shoot",
    type="shoot",
    priority="normal",
    starts_at=datetime(2027, 1, 1, 9, 30, tzinfo=UTC),  # Friday, 15:00 in India
    ends_at=datetime(2027, 1, 1, 10, 30, tzinfo=UTC),
)
ALWAYS_OPEN = Availability(weekly={day: [TimeRange("09:00", "18:00")] for day in range(7)}, unavailable=[])


@dataclass
class FakeAnswer:
    reply: str = ""
    changes: list = field(default_factory=list)
    clashes: list = field(default_factory=list)
    confirmations: list = field(default_factory=list)


def is_right(message, events=(), availability=ALWAYS_OPEN, **answer):
    [request] = [one for one in AGENT_REQUESTS if one.message == message]
    return request.is_right(Outcome(list(events), availability, FakeAnswer(**answer)), NOW)


def test_there_are_15_requests():
    assert len(AGENT_REQUESTS) == 15


def test_it_accepts_the_right_calendar_and_refuses_a_wrong_one():
    add = "Add a shoot on Friday at 3 PM"
    assert is_right(add, [SHOOT])
    assert not is_right(add, [])
    assert not is_right(add, [SHOOT, SHOOT])
    assert not is_right(add, [replace(SHOOT, priority="high")])
    assert not is_right(add, [replace(SHOOT, starts_at=datetime(2027, 1, 8, 9, 30, tzinfo=UTC))])


def test_a_delete_must_only_ask_and_a_missing_day_must_not_be_guessed():
    confirmation = Confirmation("delete_event", "1", "Dentist", SHOOT.starts_at, SHOOT.ends_at)
    delete = "Delete my dentist appointment"
    assert is_right(delete, [SHOOT], confirmations=[confirmation])
    assert not is_right(delete, [], confirmations=[confirmation])
    assert not is_right(delete, [SHOOT])

    assert is_right("Add a shoot at 3 PM", reply="Which day?")
    assert not is_right("Add a shoot at 3 PM", reply="Which day?", changes=["a change"])


def test_weekends_must_be_free_and_other_days_must_not():
    def days_off(*days, note=""):
        return replace(ALWAYS_OPEN, unavailable=[DaysOff("1", day, day, note) for day in days])

    # The weekends of January 2027.
    weekends = [f"2027-01-{day:02}" for day in (2, 3, 9, 10, 16, 17, 23, 24, 30, 31)]
    keep_free = "Keep weekends free next month"
    assert is_right(keep_free, availability=days_off(*weekends))
    assert not is_right(keep_free, availability=days_off(*weekends[1:]))
    assert not is_right(keep_free, availability=days_off(*weekends, "2027-01-04"))
    # Every new account has a trip in its calendar, and those days don't count.
    trip = days_off("2027-01-07", note="Travelling").unavailable
    assert is_right(keep_free, availability=replace(ALWAYS_OPEN, unavailable=[*days_off(*weekends).unavailable, *trip]))


def test_each_event_before_a_request_is_in_the_future():
    for request in AGENT_REQUESTS:
        for event in request.before(NOW) if request.before else []:
            assert NOW < event.starts_at < event.ends_at
