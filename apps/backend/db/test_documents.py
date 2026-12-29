"""Scores the documents chat with the quality questions. This is a script, not a pytest file.

The search, which takes seconds:                   uv run python -m db.test_documents
The real model's answers too, which takes minutes: uv run python -m db.test_documents --answers
"""

import sys
import time

from app.ai.quality.check_answer import has_right_passage, is_right_answer
from app.ai.quality.questions import COVERED_QUESTIONS, UNCOVERED_QUESTIONS
from app.ai.rag.document_chatbot import DocumentAnswer
from app.db import pool
from app.documents.setup import document_chatbot

NEEDED = 9  # out of the 10 covered questions


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can also print ₹ into a file
    with pool:
        is_good = score_search()
        if "--answers" in sys.argv:
            are_answers_good = score_answers()
            is_good = score_refusals() and is_good and are_answers_good
    if not is_good:
        raise SystemExit(1)


def score_search() -> bool:
    print("Search: is the right passage found?")
    right = 0
    for expected in COVERED_QUESTIONS:
        passages = document_chatbot.find_passages(expected.question, expected.previous_question)
        right += report(has_right_passage(passages, expected), expected.question)
    print(f"{right} of {len(COVERED_QUESTIONS)} (needs {NEEDED})\n")
    return right >= NEEDED


def score_answers() -> bool:
    print("Answers: right words and right source?")
    right = 0
    for expected in COVERED_QUESTIONS:
        result, note = ask(expected.question, expected.previous_question)
        right += report(result is not None and is_right_answer(result, expected), expected.question, note)
    print(f"{right} of {len(COVERED_QUESTIONS)} (needs {NEEDED})\n")
    return right >= NEEDED


def score_refusals() -> bool:
    print("Not in the documents: does it say so?")
    refused = 0
    for question in UNCOVERED_QUESTIONS:
        result, note = ask(question)
        refused += report(result is not None and result.answer is None, question, note)
    print(f"{refused} of {len(UNCOVERED_QUESTIONS)} (needs all)")
    return refused == len(UNCOVERED_QUESTIONS)


def ask(question: str, previous_question: str | None = None) -> tuple[DocumentAnswer | None, str]:
    """A failed request counts as a wrong answer, and the test goes on."""
    start = time.monotonic()
    result = None
    try:
        result = document_chatbot.ask(question, previous_question)
        said = result.answer or "I couldn't find that"
    except Exception as error:  # noqa: BLE001 (any problem at all is a wrong answer)
        said = f"{type(error).__name__}: {error}"
    return result, f"{time.monotonic() - start:.0f}s: {said}"


def report(is_right: bool, question: str, note: str = "") -> bool:
    print(f"  {'right' if is_right else 'WRONG'}  {question}")
    if note:
        print(f"         {note}")
    return is_right


if __name__ == "__main__":
    main()
