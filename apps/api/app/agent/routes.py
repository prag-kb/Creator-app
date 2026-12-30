from uuid import UUID

from fastapi import APIRouter, Depends

from app.agent.schemas import AgentMessage, AgentReply, UndoResult
from app.agent.service import ask_agent
from app.agent.undo_service import undo_request
from app.auth.session import CurrentUser, require_user
from app.rate_limits import limit_ai

router = APIRouter(prefix="/agent/requests")


# The session is checked before the limit, so a visitor who is not signed in doesn't use it up.
# FastAPI calls require_user only once for a request, so CurrentUser costs nothing extra.
@router.post("", dependencies=[Depends(require_user), Depends(limit_ai)])
def ask(body: AgentMessage, user_id: CurrentUser) -> AgentReply:
    return ask_agent(user_id, body)


@router.post("/{request_id}/undo")
def undo(request_id: UUID, user_id: CurrentUser) -> UndoResult:
    return undo_request(user_id, str(request_id))
