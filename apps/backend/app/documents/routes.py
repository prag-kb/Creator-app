from fastapi import APIRouter, Depends

from app.auth.session import require_user
from app.documents.schemas import DocumentAnswerResponse, DocumentSource, QuestionBody
from app.documents.setup import document_chatbot
from app.rate_limits import limit_ai

router = APIRouter(prefix="/documents")


# The session is checked before the limit, so a visitor who is not signed in doesn't use it up.
@router.post("/ask", dependencies=[Depends(require_user), Depends(limit_ai)])
def ask(body: QuestionBody) -> DocumentAnswerResponse:
    result = document_chatbot.ask(body.question, body.previous_question)
    sources = [DocumentSource(document=one.document, page=one.page, text=one.text) for one in result.sources]
    return DocumentAnswerResponse(answer=result.answer, sources=sources)
