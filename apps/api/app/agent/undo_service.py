from collections.abc import Callable
from datetime import UTC, datetime
from typing import Literal

from app.agent.actions_repository import (
    Action,
    Item,
    delete_added_event,
    find_items,
    restore_availability,
    restore_call,
    restore_event,
    save_actions,
    take_actions,
)
from app.agent.schemas import LeftAlone, UndoResult
from app.db import transaction
from app.errors import AppError
from app.events.setup import events_service

AVAILABILITY_TITLE = "Your weekly hours and days off"  # the only item without a title of its own


def record_change(user_id: str, request_id: str, change: Callable[[], object]) -> None:
    """Makes a change and saves what is different after it, including things the clash rules moved."""
    events_service.arrange(user_id)  # a move that was already due is not part of this change
    before = find_items(user_id)
    try:
        change()
    finally:
        # Also when the change stopped halfway, so Undo can reverse the part that was saved.
        save_actions(user_id, request_id, find_differences(before, find_items(user_id)))


def find_differences(before: list[Item], after: list[Item]) -> list[Action]:
    old = {item.item_id: item.state for item in before}
    actions = []
    for item in after:
        old_state = old.get(item.item_id)
        is_new_call = item.kind == "call" and old_state is None  # the agent never adds a call
        if item.state != old_state and not is_new_call:
            actions.append(Action(item.kind, item.item_id, before=old_state, after=item.state))
    return actions


def undo_request(user_id: str, request_id: str, now: datetime | None = None) -> UndoResult:
    """Reverses everything one request changed, from the last change to the first."""
    now = now or datetime.now(UTC)
    left_alone: dict[str, LeftAlone] = {}  # by item id

    with transaction() as conn:
        actions = take_actions(user_id, request_id, now, conn)
        if not actions:
            raise AppError(404, "NOT_FOUND")

        for action in actions:
            problem = undo_action(user_id, action, now, conn)
            if problem:
                left_alone[action.item_id] = LeftAlone(title=title_of(action), reason=problem)
            else:
                left_alone.pop(action.item_id, None)

    events_service.arrange(user_id, now)  # something else may be at the old time by now
    return UndoResult(left_alone=list(left_alone.values()))


def undo_action(user_id: str, action: Action, now: datetime, conn) -> Literal["changed", "past"] | None:
    """Returns why the item was left alone, or None when it is back to how it was."""
    item_id, before, after = action.item_id, action.before, action.after

    if action.kind == "availability":
        is_undone = restore_availability(user_id, before, after, conn)
    elif before and datetime.fromisoformat(before["ends_at"]) <= now:
        return "past"
    elif action.kind == "call":
        is_undone = restore_call(user_id, item_id, before, conn)
    elif before:
        is_undone = restore_event(user_id, item_id, before, after, conn)
    else:
        is_undone = delete_added_event(user_id, item_id, after, conn)
    return None if is_undone else "changed"


def title_of(action: Action) -> str:
    return AVAILABILITY_TITLE if action.kind == "availability" else action.after["title"]
