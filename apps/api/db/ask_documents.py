"""Asks the chatbot: uv run python -m db.ask_documents "your question" """

import sys
import time

from app.db import pool
from app.documents.setup import document_chatbot


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can also print ₹ into a file
    question = " ".join(sys.argv[1:])
    if not question:
        raise SystemExit('Add a question: uv run python -m db.ask_documents "your question"')

    start = time.monotonic()
    with pool:
        result = document_chatbot.ask(question)
    answer = result.answer or "I couldn't find that in the documents."
    print(f"\n{answer}")
    for source in result.sources:
        print(f"Source: {source.document}, page {source.page}")
    print(f"({time.monotonic() - start:.0f} seconds)")


if __name__ == "__main__":
    main()
