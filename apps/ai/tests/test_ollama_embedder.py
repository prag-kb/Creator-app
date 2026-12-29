import json

import httpx
import pytest

from creatorapp_ai.model.ollama_embedder import OllamaEmbedder

embedder = OllamaEmbedder("http://localhost:11434/v1")


@pytest.fixture
def answer_with(monkeypatch):
    """Stands in for Ollama: every request gets this answer, and its body is remembered."""

    def start(body: dict, status: int = 200) -> list[dict]:
        sent = []

        def handle(request: httpx.Request) -> httpx.Response:
            assert str(request.url) == "http://localhost:11434/v1/embeddings"
            sent.append(json.loads(request.content))
            return httpx.Response(status, json=body)

        fake = httpx.Client(transport=httpx.MockTransport(handle))
        monkeypatch.setattr("creatorapp_ai.model.post_json.http", fake)
        return sent

    return start


def test_it_marks_passages_and_questions_differently(answer_with):
    sent = answer_with({"data": [{"embedding": [1]}, {"embedding": [2]}]})
    assert embedder.embed_passages(["a", "b"]) == [[1], [2]]
    assert sent == [{"model": "nomic-embed-text", "input": ["search_document: a", "search_document: b"]}]

    sent = answer_with({"data": [{"embedding": [3]}]})
    assert embedder.embed_question("c") == [3]
    assert sent == [{"model": "nomic-embed-text", "input": ["search_query: c"]}]


def test_it_fails_clearly_when_ollama_has_a_problem_or_an_embedding_is_missing(answer_with):
    answer_with({"error": "model not found"}, status=404)
    with pytest.raises(Exception, match="The AI model answered 404"):
        embedder.embed_question("c")

    answer_with({"data": [{"embedding": [1]}]})
    with pytest.raises(Exception, match="one embedding for each text"):
        embedder.embed_passages(["a", "b"])


def test_no_texts_need_no_request(answer_with):
    sent = answer_with({})
    assert embedder.embed_passages([]) == []
    assert sent == []
