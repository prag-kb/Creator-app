"""The same shapes and rules as packages/shared/src/agent.ts."""

from typing import Annotated, Literal

from pydantic import StringConstraints

from app.events.schemas import Clash
from app.schemas import ApiModel, JsTime

AGENT_MESSAGE_MAX = 300
AGENT_REPLY_MAX = 2000
AGENT_REQUESTS_PER_DAY = 20

ActionKind = Literal["event", "call", "availability"]


class PreviousTurn(ApiModel):
    """The message before this one, and what the agent replied."""

    message: Annotated[str, StringConstraints(max_length=AGENT_MESSAGE_MAX)]
    reply: Annotated[str, StringConstraints(max_length=AGENT_REPLY_MAX)]


class AgentMessage(ApiModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=AGENT_MESSAGE_MAX)]
    # Gives an answer such as "at 3 PM" its meaning.
    # It may be left out. The type has no "| None", because an explicit null is refused, as before.
    previous: PreviousTurn = None


class Times(ApiModel):
    starts_at: JsTime
    ends_at: JsTime


class AgentChange(ApiModel):
    """One thing that is different after the request. It has no times when it is about the hours or days off."""

    kind: ActionKind
    title: str
    before: Times | None  # None when the agent added it
    after: Times | None


class AgentConfirmation(ApiModel):
    """Something the agent only does after the creator presses Yes."""

    action: Literal["delete_event", "cancel_call", "decline_request"]
    id: str
    title: str
    starts_at: JsTime
    ends_at: JsTime


class AgentReply(ApiModel):
    request_id: str  # Undo needs this id
    reply: str
    changes: list[AgentChange]  # read from the database, so it is right even when the model's reply is not
    clashes: list[Clash]  # clashes that wait for the creator, about the things in `changes`
    confirmations: list[AgentConfirmation]


class LeftAlone(ApiModel):
    """What Undo did not put back."""

    title: str
    # "changed": the creator changed or deleted it since. "past": its old time is already over.
    reason: Literal["changed", "past"]


class UndoResult(ApiModel):
    left_alone: list[LeftAlone]
