from typing import Protocol


class Embedder(Protocol):
    """Turns text into embeddings: lists of numbers that are close together when the meaning is close.

    The app uses a real one and the tests use a fake one, so the search code never knows which it has.
    """

    model: str  # saved with every passage, because embeddings from two models can't be compared

    def embed_passages(self, texts: list[str]) -> list[list[float]]: ...

    def embed_question(self, question: str) -> list[float]: ...
