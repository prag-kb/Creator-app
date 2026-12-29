from typing import Annotated

from pydantic import StringConstraints

from app.schemas import ApiModel

QUESTION_MAX = 300

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=QUESTION_MAX)]


class QuestionBody(ApiModel):
    question: Question
    # Gives a short follow-up such as "and for voice?" its meaning.
    # It may be left out. The type has no "| None", because an explicit null is refused, as before.
    previous_question: Question = None


class DocumentSource(ApiModel):
    document: str
    page: int
    text: str


class DocumentAnswerResponse(ApiModel):
    answer: str | None  # null when the documents don't cover the question
    sources: list[DocumentSource]
