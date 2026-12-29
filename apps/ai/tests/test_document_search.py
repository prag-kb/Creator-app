import pytest

from creatorapp_ai.rag.document_search import DocumentSearch, EmbeddedPassage, FoundPassage
from creatorapp_ai.rag.read_documents import Passage


def count_words(text: str) -> list[float]:
    """Counts two words, so "closest" is easy to predict. No real model is called."""
    return [text.count("call"), text.count("refund")]


class FakeEmbedder:
    model = "fake"

    def embed_passages(self, texts):
        return [count_words(text) for text in texts]

    def embed_question(self, question):
        return count_words(question)


class FakeStore:
    def __init__(self):
        self.model = ""
        self.saved = []

    def replace_all(self, model, passages):
        self.model = model
        self.saved = passages

    def find_closest(self, model, embedding, limit):
        if model != self.model:
            return []
        found = [
            FoundPassage(
                saved.document,
                saved.page,
                saved.text,
                similarity=saved.embedding[0] * embedding[0] + saved.embedding[1] * embedding[1],
            )
            for saved in self.saved
        ]
        return sorted(found, key=lambda passage: passage.similarity, reverse=True)[:limit]


PRICE = Passage(document="pricing.pdf", page=1, text="A call costs 1500")
REFUND = Passage(document="policies.pdf", page=2, text="A refund takes 7 days")


@pytest.fixture
def store():
    return FakeStore()


@pytest.fixture
def search(store):
    return DocumentSearch(FakeEmbedder(), store)


def test_it_finds_the_closest_passage_with_its_document_and_page(search):
    search.load([PRICE, REFUND])
    assert search.search("How do I get a refund?", 1) == [
        FoundPassage(document="policies.pdf", page=2, text="A refund takes 7 days", similarity=1)
    ]


def test_loading_again_replaces_the_old_passages(search, store):
    search.load([PRICE, REFUND])
    search.load([PRICE])
    assert store.saved == [EmbeddedPassage(document="pricing.pdf", page=1, text="A call costs 1500", embedding=[1, 0])]
