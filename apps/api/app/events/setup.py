"""Dependency injection: the service is given its storage here, so tests can give it a fake one."""

from app.events import repository
from app.events.service import EventsService

# The storage is the repository module itself: it has the functions that EventsRepository asks for.
events_service = EventsService(repository)
