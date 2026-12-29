import re

from creatorapp_ai.quality.questions import CoveredQuestion
from creatorapp_ai.rag.document_chatbot import DocumentAnswer
from creatorapp_ai.rag.read_documents import Passage


def has_right_passage(passages: list[Passage], expected: CoveredQuestion) -> bool:
    # A PDF line can end in the middle of the words we look for, so line breaks count as spaces.
    return any(expected.passage_has in re.sub(r"\s+", " ", passage.text) for passage in passages)


def is_right_answer(given: DocumentAnswer, expected: CoveredQuestion) -> bool:
    """Right means: the expected words are in the answer, and it names the passage they came from."""
    words = (given.answer or "").lower()
    has_words = all(part.lower() in words for part in expected.answer_has)
    return has_words and has_right_passage(given.sources, expected)
