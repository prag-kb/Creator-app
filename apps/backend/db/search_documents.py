"""Shows the 5 closest passages: uv run python -m db.search_documents "your question" """

import sys

from app.db import pool
from app.documents.setup import document_search


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can also print ₹ into a file
    question = " ".join(sys.argv[1:])
    if not question:
        raise SystemExit('Add a question: uv run python -m db.search_documents "your question"')

    with pool:
        passages = document_search.search(question)
    if not passages:
        print("No passages saved yet. Run: uv run python -m db.load_documents")
    for passage in passages:
        print(f"\n--- {passage.similarity:.2f}  {passage.document}, page {passage.page}\n{passage.text}")


if __name__ == "__main__":
    main()
