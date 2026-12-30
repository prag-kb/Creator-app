"""Scores the calendar agent with the real model, which takes about 8 minutes. This is a script, not a pytest file.

All requests:                    uv run --env-file .env.test python -m db.test_agent
Only the ones with these words:  uv run --env-file .env.test python -m db.test_agent dentist

It uses the test database, so don't run it together with the tests.
"""

import sys
import time
from datetime import UTC, datetime
from uuid import uuid4

from psycopg.conninfo import conninfo_to_dict

from ai.agent.creator_calendar import Availability
from ai.quality.requests import AGENT_REQUESTS, AgentRequest, Outcome, QualityEvent
from app.agent.creator_calendar import RealCalendar
from app.agent.schemas import AgentMessage
from app.agent.service import ask_agent
from app.config import settings
from app.db import pool, query
from app.events.schemas import EventInput
from app.events.setup import events_service

NEEDED = 13  # out of 15
EMAIL = "quality-test@example.com"


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can also print ₹ into a file
    if "test" not in conninfo_to_dict(settings.database_url).get("dbname", ""):
        raise SystemExit("This test only runs with a test database, so its name must contain 'test'.")

    words = " ".join(sys.argv[1:]).lower()
    requests = [request for request in AGENT_REQUESTS if words in request.message.lower()]
    print(f"Agent with {settings.ai_model}: is the calendar right afterwards?")
    with pool:
        right = sum(run_request(request) for request in requests)  # True counts as 1

    needed = len(requests) if words else NEEDED
    print(f"{right} of {len(requests)} (needs {needed})")
    if right < needed:
        raise SystemExit(1)


def run_request(request: AgentRequest) -> bool:
    """Each request gets a new account, so one can't change the result of another."""
    query("DELETE FROM users WHERE email = $1", [EMAIL])  # left over when an earlier test was stopped
    user_id = query("INSERT INTO users (email) VALUES ($1) RETURNING id", [EMAIL])[0]["id"]
    start = time.monotonic()
    try:
        return score(request, user_id, start)
    except Exception as error:  # noqa: BLE001 (a failed request counts as wrong, and the test goes on)
        report(False, request.message, f"{seconds_since(start)}s: {type(error).__name__}: {error}")
        return False
    finally:
        query("DELETE FROM users WHERE id = $1", [user_id])


def score(request: AgentRequest, user_id: str, start: float) -> bool:
    now = datetime.now(UTC)
    events_before = request.before(now) if request.before else []
    for event in events_before:
        events_service.add(user_id, to_event_input(event))

    answer = ask_agent(user_id, AgentMessage(message=request.message))
    events = find_events(user_id)
    is_right = request.is_right(Outcome(events, find_availability(user_id), answer), now)

    [run] = query("SELECT rounds, tokens FROM agent_runs WHERE creator_id = $1", [user_id])
    cost = f"{seconds_since(start)}s, {run['rounds']} rounds, {run['tokens']} tokens"
    report(is_right, request.message, f"{cost}: {answer.reply}")
    if not is_right:
        for event in events:
            print(f"         {event.title}: {event.starts_at} to {event.ends_at}")
    return is_right


def to_event_input(event: QualityEvent) -> EventInput:
    return EventInput(
        title=event.title,
        type=event.type,
        priority=event.priority,
        starts_at=event.starts_at,
        ends_at=event.ends_at,
    )


def find_events(user_id: str) -> list[QualityEvent]:
    events = events_service.get_overview(user_id).events
    return [
        QualityEvent(event.title, event.type, event.priority, event.starts_at, event.ends_at, event.id)
        for event in events
    ]


def find_availability(user_id: str) -> Availability:
    return RealCalendar(user_id, str(uuid4())).get_availability()  # reading needs no real request id


def seconds_since(start: float) -> int:
    return round(time.monotonic() - start)


def report(is_right: bool, message: str, note: str) -> None:
    print(f"  {'right' if is_right else 'WRONG'}  {message}\n         {note}")


if __name__ == "__main__":
    main()
