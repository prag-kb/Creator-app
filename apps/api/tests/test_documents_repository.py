import pytest
from creatorapp_ai.rag.document_search import EmbeddedPassage, FoundPassage

from app.db import query
from app.documents import repository


def embedding_of(first: float, second: float) -> list[float]:
    """An embedding of 768 numbers that are all zero, except for the first two."""
    return [first, second] + [0] * 766


def price(embedding):
    return EmbeddedPassage("pricing.pdf", 1, "A call costs ₹1,500", embedding)


def refund(embedding):
    return EmbeddedPassage("policies.pdf", 2, "A refund takes 7 days", embedding)


def both(embedding):
    return EmbeddedPassage("policies.pdf", 3, "A refund of the call price", embedding)


def saved_texts() -> list[str]:
    return [row["text"] for row in query("SELECT text FROM document_passages")]


def test_the_closest_passages_come_first_up_to_the_limit():
    passages = [price(embedding_of(1, 0)), refund(embedding_of(0, 1)), both(embedding_of(1, 1))]
    repository.replace_all("model-a", passages)

    assert repository.find_closest("model-a", embedding_of(0, 2), 2) == [
        FoundPassage("policies.pdf", 2, "A refund takes 7 days", similarity=1),
        FoundPassage("policies.pdf", 3, "A refund of the call price", similarity=pytest.approx(0.707, abs=0.001)),
    ]


def test_embeddings_from_another_model_are_never_compared():
    repository.replace_all("model-a", [price(embedding_of(1, 0))])
    assert repository.find_closest("model-b", embedding_of(1, 0), 5) == []


def test_the_old_passages_are_replaced_but_kept_when_the_new_ones_can_not_be_saved():
    repository.replace_all("model-a", [price(embedding_of(1, 0))])
    repository.replace_all("model-a", [refund(embedding_of(0, 1))])
    assert saved_texts() == ["A refund takes 7 days"]

    with pytest.raises(Exception, match="expected 768 dimensions"):
        repository.replace_all("model-a", [price([1, 2, 3])])
    assert saved_texts() == ["A refund takes 7 days"]
