"""Reads the PDFs, embeds them and saves them. Run it again after changing a PDF:

uv run python -m db.load_documents
"""

from pathlib import Path

from creatorapp_ai.rag.read_documents import read_documents

from app.db import pool
from app.documents.setup import document_search

APPS_FOLDER = Path(__file__).parent.parent.parent
DOCUMENTS_FOLDER = APPS_FOLDER / "ai" / "documents"


def main() -> None:
    result = read_documents(DOCUMENTS_FOLDER)
    for file in result.skipped:
        print(f"Skipped {file.document}: {file.reason}")
    if not result.passages:
        raise SystemExit(f"No passages found in {DOCUMENTS_FOLDER}. Nothing was changed.")

    print(f"Embedding {len(result.passages)} passages. This can take a minute...")
    with pool:
        document_search.load(result.passages)
    print(f"Saved {len(result.passages)} passages")


if __name__ == "__main__":
    main()
