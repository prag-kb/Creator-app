from dataclasses import dataclass, field
from pathlib import Path

from pypdf import PdfReader

from creatorapp_ai.rag.split_text import split_text

# pypdf gives this invisible character for some bullets. The old library gave the bullet itself.
UNREADABLE_BULLET = "\x7f"


@dataclass
class Passage:
    """The document and page are kept with every passage, because the chatbot names them in its answer."""

    document: str
    page: int
    text: str


@dataclass
class SkippedFile:
    document: str
    reason: str


@dataclass
class DocumentsResult:
    passages: list[Passage] = field(default_factory=list)
    skipped: list[SkippedFile] = field(default_factory=list)


def read_documents(folder: Path) -> DocumentsResult:
    result = DocumentsResult()
    names = sorted(path.name for path in folder.iterdir() if not path.name.startswith("."))

    for document in names:
        if not document.lower().endswith(".pdf"):
            result.skipped.append(SkippedFile(document, "Not a PDF"))
            continue
        try:
            passages = read_pdf(folder / document)
        # A broken PDF can fail in many ways, and the others must still be read.
        except Exception as error:  # noqa: BLE001
            result.skipped.append(SkippedFile(document, f"Could not be read: {error}"))
            continue
        if not passages:
            result.skipped.append(SkippedFile(document, "No text found. It may be a scan"))
        result.passages.extend(passages)
    return result


def read_pdf(path: Path) -> list[Passage]:
    return [
        Passage(document=path.name, page=page_number, text=text)
        for page_number, page in enumerate(PdfReader(path).pages, start=1)
        for text in split_text(page.extract_text().replace(UNREADABLE_BULLET, "•"))
    ]
