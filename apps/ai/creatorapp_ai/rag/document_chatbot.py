from dataclasses import dataclass

from pydantic import BaseModel, StrictBool, StrictInt

from creatorapp_ai.model.llm_client import LlmClient, Prompt
from creatorapp_ai.rag.document_search import DocumentSearch, FoundPassage
from creatorapp_ai.rag.read_documents import Passage

INSTRUCTIONS = """You answer questions about the creator Ananya Kapoor, using only the numbered passages.
"answer" is a short, direct answer in one to three full sentences. Do not write passage numbers in it.
"sources" lists the numbers of the passages that contain the answer.
If a passage says that something is not offered or not allowed, that is the answer: say so.
If the passages do not contain the answer, set "found" to false, "answer" to "" and "sources" to [].
If the question is short, use the previous question to understand it.
If the question is general, such as "price?" or "refund policy?", give the main facts: the actual prices, or the rule \
that applies most often.
Never use anything you know from outside the passages."""


@dataclass
class DocumentAnswer:
    answer: str | None  # None when the documents don't cover the question
    sources: list[Passage]


class ModelAnswer(BaseModel):
    """What the model must write. It fills in the fields in this order."""

    found: StrictBool
    answer: str
    sources: list[StrictInt]


class DocumentChatbot:
    def __init__(self, search: DocumentSearch, llm: LlmClient):
        self.search = search
        self.llm = llm

    def ask(self, question: str, previous_question: str | None = None) -> DocumentAnswer:
        """A follow-up such as "and for voice?" only makes sense with the question before it."""
        passages = self.find_passages(question, previous_question)
        if not passages:
            return DocumentAnswer(answer=None, sources=[])

        prompt = Prompt(INSTRUCTIONS, write_message(passages, question, previous_question))
        return check_sources(self.llm.ask(prompt, ModelAnswer), passages)

    def find_passages(self, question: str, previous_question: str | None = None) -> list[FoundPassage]:
        """The question may continue the previous one or change the subject, so this searches for both."""
        if not previous_question:
            return self.search.search(question, 5)
        together = self.search.search(f"{previous_question}\n{question}", 3)
        alone = self.search.search(question, 2)
        known_texts = [passage.text for passage in together]
        return together + [passage for passage in alone if passage.text not in known_texts]


def write_message(passages: list[FoundPassage], question: str, previous_question: str | None) -> str:
    previous = f"Previous question: {previous_question}\n" if previous_question else ""
    return f"{number_passages(passages)}\n\n{previous}Question: {question}"


def number_passages(passages: list[FoundPassage]) -> str:
    return "\n\n".join(
        f"[{number}] {passage.document}, page {passage.page}\n{passage.text}"
        for number, passage in enumerate(passages, start=1)
    )


def check_sources(reply: ModelAnswer, passages: list[FoundPassage]) -> DocumentAnswer:
    """The model only gives numbers, and we look them up. So it can't invent a document or a page,
    and an answer without a real source is not shown."""
    cited = [
        Passage(passage.document, passage.page, passage.text)
        for number, passage in enumerate(passages, start=1)
        if number in reply.sources
    ]
    answer = reply.answer.strip()
    if not reply.found or not answer or not cited:
        return DocumentAnswer(answer=None, sources=[])
    return DocumentAnswer(answer=answer, sources=cited)
