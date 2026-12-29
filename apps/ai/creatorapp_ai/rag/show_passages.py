"""Prints how the PDFs in the documents folder are split: uv run python -m creatorapp_ai.rag.show_passages"""

import sys
from pathlib import Path

from creatorapp_ai.rag.read_documents import read_documents

DOCUMENTS_FOLDER = Path(__file__).parent.parent.parent / "documents"


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # so Windows can also print ₹ into a file
    result = read_documents(DOCUMENTS_FOLDER)
    for passage in result.passages:
        size = len(passage.text)
        print(f"\n--- {passage.document}, page {passage.page} ({size} characters)\n{passage.text}")
    for file in result.skipped:
        print(f"\nSkipped {file.document}: {file.reason}")

    document_count = len({passage.document for passage in result.passages})
    print(f"\n{document_count} document(s), {len(result.passages)} passage(s)")
    if document_count == 0:
        print("Add PDF files to apps/ai/documents, then run this again.")


if __name__ == "__main__":
    main()
