import json

import httpx
import pytest
from creatorapp_ai.rag.document_search import EmbeddedPassage

from app.documents import repository

EMBEDDING = [1] + [0] * 767
PRICE = {"document": "pricing.pdf", "page": 1, "text": "A video call costs ₹1,500"}


@pytest.fixture(autouse=True)
def one_saved_passage(clean_start):
    repository.replace_all("nomic-embed-text", [EmbeddedPassage(**PRICE, embedding=EMBEDDING)])


@pytest.fixture
def replace_ollama(monkeypatch):
    """Only the requests to Ollama are fake. Everything else in the chain is real."""

    def replace(handle):
        fake = httpx.Client(transport=httpx.MockTransport(handle))
        monkeypatch.setattr("creatorapp_ai.model.post_json.http", fake)

    return replace


@pytest.fixture
def model_answers(replace_ollama):
    def start(found: bool, answer: str, sources: list[int]) -> list[httpx.Request]:
        requests = []
        content = json.dumps({"found": found, "answer": answer, "sources": sources})

        def handle(request: httpx.Request) -> httpx.Response:
            requests.append(request)
            if request.url.path.endswith("/embeddings"):
                return httpx.Response(200, json={"data": [{"embedding": EMBEDDING}]})
            return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

        replace_ollama(handle)
        return requests

    return start


@pytest.fixture
def signed_in(new_client):
    client = new_client()
    client.post("/api/auth/register", json={"email": "aanya@example.com", "password": "Creator@123"})
    return client


def ask(client, question="What does a call cost?", **more):
    return client.post("/api/documents/ask", json={"question": question, **more})


def test_it_needs_a_session_and_a_question_and_does_not_call_the_model_without_them(
    new_client, signed_in, model_answers
):
    requests = model_answers(True, "Yes", [1])
    assert ask(new_client()).status_code == 401

    for response in (
        ask(signed_in, "  "),
        ask(signed_in, "a" * 301),
        ask(signed_in, previousQuestion=" "),
        ask(signed_in, previousQuestion=None),
        signed_in.post("/api/documents/ask", json={}),
    ):
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_FAILED"
    assert requests == []


def test_it_answers_with_the_source(signed_in, model_answers):
    model_answers(True, "It costs ₹1,500.", [1])
    response = ask(signed_in)
    assert response.status_code == 200
    assert response.json() == {"answer": "It costs ₹1,500.", "sources": [PRICE]}


def test_it_passes_the_previous_question_on_and_trims_both(signed_in, model_answers):
    requests = model_answers(True, "₹1,300", [1])
    ask(signed_in, f" {'a' * 300} ", previousQuestion=" price? ")
    message = json.loads(requests[-1].content)["messages"][-1]["content"]
    assert message.endswith(f"\n\nPrevious question: price?\nQuestion: {'a' * 300}")


def test_it_says_when_nothing_was_found(signed_in, model_answers):
    model_answers(False, "", [])
    assert ask(signed_in).json() == {"answer": None, "sources": []}


def test_a_clear_error_when_the_model_is_off(signed_in, replace_ollama, caplog):
    def refuse(_request):
        raise httpx.ConnectError("refused")

    replace_ollama(refuse)
    response = ask(signed_in)
    assert response.status_code == 503
    assert response.json()["error"] == {
        "code": "AI_UNAVAILABLE",
        "message": "The assistant can't answer right now. Please try again later.",
    }
    assert "The AI model did not answer. Is Ollama running?" in caplog.text


def test_10_questions_a_minute_are_allowed(new_client, signed_in, model_answers):
    model_answers(False, "", [])
    # Signed-out visitors are refused before the limit, so they don't use it up.
    assert ask(new_client()).status_code == 401
    assert [ask(signed_in).status_code for _ in range(10)] == [200] * 10
    # The limit comes before the check of the body.
    assert ask(signed_in, "").status_code == 429
