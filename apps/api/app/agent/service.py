from dataclasses import asdict

from ai.agent.calendar_agent import AgentResult, AgentTurn, CalendarAgent
from ai.agent.calendar_toolbox import CalendarToolbox
from ai.agent.creator_words import CreatorRequest
from app.agent.actions_repository import Action, find_actions
from app.agent.creator_calendar import RealCalendar
from app.agent.runs_repository import finish_run, start_run
from app.agent.schemas import (
    AGENT_REQUESTS_PER_DAY,
    AgentChange,
    AgentConfirmation,
    AgentMessage,
    AgentReply,
    Times,
)
from app.agent.undo_service import title_of
from app.errors import AppError
from app.events.setup import events_service
from app.llm import llm

agent = CalendarAgent(llm)


def ask_agent(user_id: str, message: AgentMessage) -> AgentReply:
    request_id = start_run(user_id, AGENT_REQUESTS_PER_DAY)
    if request_id is None:
        raise AppError(
            429,
            "DAILY_LIMIT",
            f"You have used your {AGENT_REQUESTS_PER_DAY} requests for today. Please try again tomorrow.",
        )

    request = CreatorRequest(message.message, is_follow_up=message.previous is not None)
    toolbox = CalendarToolbox(RealCalendar(user_id, request_id), request=request)
    result = run_agent(request_id, message, toolbox)

    actions = find_actions(user_id, request_id)
    changed_ids = {action.item_id for action in actions}
    clashes = events_service.get_overview(user_id).clashes
    return AgentReply(
        request_id=request_id,
        reply=result.reply,
        changes=summarize(actions),
        clashes=[clash for clash in clashes if clash.id in changed_ids],
        confirmations=[AgentConfirmation(**asdict(one)) for one in toolbox.confirmations],
    )


def run_agent(request_id: str, message: AgentMessage, toolbox: CalendarToolbox) -> AgentResult:
    """Runs the agent, and saves how it ended."""
    previous = AgentTurn(message.previous.message, message.previous.reply) if message.previous else None
    try:
        result = agent.run(message.message, toolbox, previous)
    except Exception:
        finish_run(request_id, "failed")  # a failed request doesn't count for the daily limit
        raise
    finish_run(request_id, "finished" if result.is_finished else "stopped", result.rounds, result.tokens)
    return result


def summarize(actions: list[Action]) -> list[AgentChange]:
    """One line for each item, from how it was at the start to how it is at the end."""
    changes: dict[str, AgentChange] = {}  # by item id
    for action in actions:
        first = changes.get(action.item_id)
        changes[action.item_id] = AgentChange(
            kind=action.kind,
            title=title_of(action),
            before=first.before if first else to_times(action.before),
            after=to_times(action.after),
        )
    return list(changes.values())


def to_times(state: dict | None) -> Times | None:
    """None for something that was not there yet, and for the weekly hours."""
    if state is None or "starts_at" not in state:
        return None
    return Times(starts_at=state["starts_at"], ends_at=state["ends_at"])
