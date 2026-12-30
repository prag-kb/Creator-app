"""The service with a fake repository that keeps events in a list. No database is needed."""

from datetime import UTC, datetime, timedelta

import pytest

from app.availability.defaults import build_default_availability
from app.availability.schemas import Availability, UnavailableDays
from app.errors import AppError
from app.events.clash import CalendarItem, Slot
from app.events.schemas import CalendarEvent, EventInput
from app.events.service import EventsService


class FakeRepository:
    def __init__(self):
        self.events: list[CalendarEvent] = []
        self.time_set_at: dict[str, datetime] = {}  # by event id
        self.availability: Availability | None = None

    def find_events(self, user_id, now):
        return list(self.events)

    def find_calendar(self, user_id, now):
        return [
            CalendarItem(
                id=event.id,
                kind="event",
                title=event.title,
                starts_at=event.starts_at,
                ends_at=event.ends_at,
                priority=event.priority,
                time_set_at=self.time_set_at[event.id],
            )
            for event in self.events
        ]

    def find_availability(self, user_id):
        return self.availability

    def add_event(self, user_id, event, now):
        event_id = str(len(self.events) + 1)
        self.events.append(CalendarEvent(id=event_id, moved_from=None, **event.model_dump()))
        self.time_set_at[event_id] = now

    def update_event(self, user_id, event_id, event, now):
        return self.change(event_id, now, moved_from=None, **event.model_dump())

    def delete_event(self, user_id, event_id):
        count = len(self.events)
        self.events = [event for event in self.events if event.id != event_id]
        return len(self.events) < count

    def move_item(self, user_id, item, slot, now):
        self.change(item.id, now, starts_at=slot.starts_at, ends_at=slot.ends_at, moved_from=item.starts_at)

    def change(self, event_id, now, **changes):
        for index, event in enumerate(self.events):
            if event.id == event_id:
                self.events[index] = event.model_copy(update=changes)
                self.time_set_at[event_id] = now
                return True
        return False


NOW = datetime(2027, 1, 7, 4, 30, tzinfo=UTC)  # Thursday 10 AM in India
SHOOT = EventInput(
    title="Studio shoot",
    type="shoot",
    starts_at="2027-01-08T09:30:00.000Z",  # Friday 3 PM to 5 PM in India
    ends_at="2027-01-08T11:30:00.000Z",
)
DENTIST = SHOOT.model_copy(update={"title": "Dentist"})
AFTER_THE_SHOOT = datetime(2027, 1, 8, 12, 0, tzinfo=UTC)


@pytest.fixture
def service():
    return EventsService(FakeRepository())


def test_it_adds_an_event_and_shows_a_clash_when_a_second_one_is_added_over_it(service):
    assert service.add("user", SHOOT, NOW).clashes == []

    overview = service.add("user", DENTIST, NOW + timedelta(minutes=1))
    assert len(overview.events) == 2
    assert [clash.model_dump(mode="json", by_alias=True) for clash in overview.clashes] == [
        {
            "id": "2",
            "title": "Dentist",
            "withTitle": "Studio shoot",
            "freeSlot": {"startsAt": "2027-01-08T12:00:00.000Z", "endsAt": "2027-01-08T14:00:00.000Z"},
            "movesAt": "2027-01-07T05:01:00.000Z",
        }
    ]


def test_it_moves_the_later_one_when_30_minutes_pass_without_an_answer(service):
    service.add("user", SHOOT, NOW)
    service.add("user", DENTIST, NOW)
    overview = service.get_overview("user", NOW + timedelta(minutes=30))
    assert overview.clashes == []
    shoot, dentist = overview.events
    assert (shoot.title, shoot.starts_at, shoot.moved_from) == ("Studio shoot", SHOOT.starts_at, None)
    assert (dentist.starts_at, dentist.moved_from) == (AFTER_THE_SHOOT, SHOOT.starts_at)


def test_raising_the_priority_moves_the_other_one(service):
    service.add("user", SHOOT, NOW)
    service.add("user", DENTIST, NOW)
    overview = service.update("user", "2", DENTIST.model_copy(update={"priority": "high"}), NOW)
    shoot, dentist = overview.events
    assert (shoot.title, shoot.moved_from) == ("Studio shoot", SHOOT.starts_at)
    assert (dentist.title, dentist.starts_at) == ("Dentist", SHOOT.starts_at)


def test_it_refuses_an_event_that_is_already_over_and_an_unknown_event(service):
    with pytest.raises(AppError) as over:
        service.add("user", SHOOT, SHOOT.ends_at)
    assert (over.value.status, over.value.code) == (400, "VALIDATION_FAILED")
    assert over.value.message == "This event is already over"

    with pytest.raises(AppError) as unknown:
        service.update("user", "9", SHOOT, NOW)
    assert (unknown.value.status, unknown.value.code) == (404, "NOT_FOUND")
    with pytest.raises(AppError) as unknown:
        service.delete("user", "9", NOW)
    assert (unknown.value.status, unknown.value.code) == (404, "NOT_FOUND")


def test_it_finds_free_times_on_each_date(service):
    service.add("user", SHOOT, NOW)
    # The default hours have days off from the 10th day on: the 17th is one, the 8th is not.
    slots = service.find_free("user", ["2027-01-08", "2027-01-17"], 5 * 60, NOW)
    assert slots == [
        Slot(datetime(2027, 1, 8, 2, 30, tzinfo=UTC), datetime(2027, 1, 8, 9, 30, tzinfo=UTC)),
    ]


def test_it_finds_the_free_times_of_every_date_in_the_order_of_the_dates(service):
    service.add("user", SHOOT, NOW)
    slots = service.find_free("user", ["2027-01-08", "2027-01-09", "2027-01-10"], 60, NOW)
    assert slots == [
        Slot(datetime(2027, 1, 8, 2, 30, tzinfo=UTC), SHOOT.starts_at),
        Slot(SHOOT.ends_at, datetime(2027, 1, 8, 15, 30, tzinfo=UTC)),
        Slot(datetime(2027, 1, 9, 2, 30, tzinfo=UTC), datetime(2027, 1, 9, 15, 30, tzinfo=UTC)),
        Slot(datetime(2027, 1, 10, 2, 30, tzinfo=UTC), datetime(2027, 1, 10, 15, 30, tzinfo=UTC)),
    ]


def test_it_uses_the_saved_availability_and_not_the_default_one():
    repository = FakeRepository()
    repository.availability = build_default_availability(NOW)
    repository.availability.unavailable = [UnavailableDays(id="1", from_="2027-01-08", to="2027-01-08", note="")]
    service = EventsService(repository)

    assert service.find_free("user", ["2027-01-08"], 60, NOW) == []
    service.add("user", SHOOT, NOW)
    [clash] = service.add("user", DENTIST, NOW).clashes
    assert clash.free_slot.starts_at == datetime(2027, 1, 9, 2, 30, tzinfo=UTC)  # 8 AM the next day
