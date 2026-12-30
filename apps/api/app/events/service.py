from datetime import UTC, datetime
from typing import Protocol

from app.availability.defaults import build_default_availability
from app.availability.schemas import Availability
from app.errors import AppError
from app.events.clash import CalendarItem, Slot, WaitingClash, arrange_calendar, find_free_stretches
from app.events.schemas import CalendarEvent, Clash, EventInput, EventsOverview, FreeSlot


class EventsRepository(Protocol):
    """What the service needs from its storage. The real one uses PostgreSQL, and a test can pass a fake."""

    def find_events(self, user_id: str, now: datetime) -> list[CalendarEvent]: ...
    def find_calendar(self, user_id: str, now: datetime) -> list[CalendarItem]: ...
    def find_availability(self, user_id: str) -> Availability | None: ...
    def add_event(self, user_id: str, event: EventInput, now: datetime) -> None: ...

    # These two return False when this creator has no such event.
    def update_event(self, user_id: str, event_id: str, event: EventInput, now: datetime) -> bool: ...
    def delete_event(self, user_id: str, event_id: str) -> bool: ...

    def move_item(self, user_id: str, item: CalendarItem, slot: Slot, now: datetime) -> None: ...


class EventsService:
    """Leave `now` out to use the current time. The tests pass their own."""

    def __init__(self, repository: EventsRepository):
        self.repository = repository

    def get_overview(self, user_id: str, now: datetime | None = None) -> EventsOverview:
        now = now or datetime.now(UTC)
        clashes = self.arrange(user_id, now)  # first, because it can move events
        events = self.repository.find_events(user_id, now)
        return EventsOverview(events=events, clashes=clashes)

    def add(self, user_id: str, event: EventInput, now: datetime | None = None) -> EventsOverview:
        now = now or datetime.now(UTC)
        check_not_over(event, now)
        self.repository.add_event(user_id, event, now)
        return self.get_overview(user_id, now)

    def update(self, user_id: str, event_id: str, event: EventInput, now: datetime | None = None) -> EventsOverview:
        now = now or datetime.now(UTC)
        check_not_over(event, now)
        if not self.repository.update_event(user_id, event_id, event, now):
            raise AppError(404, "NOT_FOUND")
        return self.get_overview(user_id, now)

    def delete(self, user_id: str, event_id: str, now: datetime | None = None) -> EventsOverview:
        if not self.repository.delete_event(user_id, event_id):
            raise AppError(404, "NOT_FOUND")
        return self.get_overview(user_id, now)

    def find_free(self, user_id: str, dates: list[str], minutes: int, now: datetime | None = None) -> list[Slot]:
        """Free times on these dates that are at least this long."""
        now = now or datetime.now(UTC)
        calendar = self.repository.find_calendar(user_id, now)
        availability = self.find_availability(user_id, now)

        slots = []
        for day in dates:
            slots.extend(find_free_stretches(day, minutes, calendar, availability, now))
        return slots

    def arrange(self, user_id: str, now: datetime | None = None) -> list[Clash]:
        """Moves what has to move, and returns the clashes that wait for the creator."""
        now = now or datetime.now(UTC)
        calendar = self.repository.find_calendar(user_id, now)
        moves, clashes = arrange_calendar(calendar, self.find_availability(user_id, now), now)

        for move in moves:
            self.repository.move_item(user_id, move.item, move.slot, now)
        return [to_clash(clash) for clash in clashes]

    def find_availability(self, user_id: str, now: datetime) -> Availability:
        return self.repository.find_availability(user_id) or build_default_availability(now)


def check_not_over(event: EventInput, now: datetime) -> None:
    if event.ends_at <= now:
        raise AppError(400, "VALIDATION_FAILED", "This event is already over")


def to_clash(clash: WaitingClash) -> Clash:
    slot = clash.slot
    return Clash(
        id=clash.item.id,
        title=clash.item.title,
        with_title=clash.other.title,
        free_slot=FreeSlot(starts_at=slot.starts_at, ends_at=slot.ends_at) if slot else None,
        moves_at=clash.moves_at,
    )
