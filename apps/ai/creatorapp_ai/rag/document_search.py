from dataclasses import dataclass
from typing import Protocol

from creatorapp_ai.model.embedder import Embedder
from creatorapp_ai.rag.read_documents import Passage


@dataclass
class EmbeddedPassage(Passage):
    embedding: list[float]


@dataclass
class FoundPassage(Passage):
    similarity: float  # 1 is the same meaning, 0 is unrelated


class PassageStore(Protocol):
    """What the search needs from its storage. The API passes in one that uses PostgreSQL."""

    def replace_all(self, model: str, passages: list[EmbeddedPassage]) -> None: ...

    def find_closest(self, model: str, embedding: list[float], limit: int) -> list[FoundPassage]: ...


class DocumentSearch:
    def __init__(self, embedder: Embedder, store: PassageStore):
        self.embedder = embedder
        self.store = store

    def load(self, passages: list[Passage]) -> None:
        """Replaces everything, so a passage from a deleted or changed PDF can't stay behind."""
        embeddings = self.embedder.embed_passages([passage.text for passage in passages])
        embedded = [
            EmbeddedPassage(passage.document, passage.page, passage.text, embedding)
            for passage, embedding in zip(passages, embeddings, strict=True)
        ]
        self.store.replace_all(self.embedder.model, embedded)

    def search(self, question: str, limit: int = 5) -> list[FoundPassage]:
        embedding = self.embedder.embed_question(question)
        return self.store.find_closest(self.embedder.model, embedding, limit)
