"""Every action answers with all events and clashes, so the page can show them right away."""

from uuid import UUID

from fastapi import APIRouter

from app.auth.session import CurrentUser
from app.events.schemas import EventInput, EventsOverview
from app.events.setup import events_service

router = APIRouter(prefix="/events")


@router.get("")
def get_events(user_id: CurrentUser) -> EventsOverview:
    return events_service.get_overview(user_id)


@router.post("", status_code=201)
def add_event(body: EventInput, user_id: CurrentUser) -> EventsOverview:
    return events_service.add(user_id, body)


@router.put("/{event_id}")
def update_event(event_id: UUID, body: EventInput, user_id: CurrentUser) -> EventsOverview:
    return events_service.update(user_id, str(event_id), body)


@router.delete("/{event_id}")
def delete_event(event_id: UUID, user_id: CurrentUser) -> EventsOverview:
    return events_service.delete(user_id, str(event_id))
