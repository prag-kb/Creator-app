import json
from pathlib import Path

import pytest

from creatorapp_ai.rag.document_chatbot import DocumentAnswer, DocumentChatbot, ModelAnswer
from creatorapp_ai.rag.document_search import FoundPassage
from creatorapp_ai.rag.read_documents import Passage

PRICE = Passage(document="pricing.pdf", page=1, text="A video call costs ₹1,500")
REFUND = Passage(document="policies.pdf", page=2, text="A refund takes 7 days")
NOT_FOUND = DocumentAnswer(answer=None, sources=[])


class FakeLlm:
    """Gives the answer we choose, and remembers what it was asked."""

    def __init__(self, answer: ModelAnswer):
        self.answer = answer
        self.prompts = []

    def ask(self, prompt, answer_type, on_reply=None):
        assert answer_type is ModelAnswer
        self.prompts.append(prompt)
        return self.answer


class FakeSearch:
    """Always finds the same passages, and remembers what it searched for."""

    def __init__(self, passages: list[Passage]):
        self.found = [FoundPassage(one.document, one.page, one.text, similarity=0.7) for one in passages]
        self.searches = []

    def search(self, question, limit=5):
        self.searches.append((question, limit))
        return self.found


def chatbot_with(found, answer, sources, passages=(PRICE, REFUND)):
    llm = FakeLlm(ModelAnswer(found=found, answer=answer, sources=sources))
    search = FakeSearch(passages)
    return DocumentChatbot(search, llm), llm, search


def test_it_answers_from_the_passages_and_names_the_document_and_page():
    chatbot, llm, _ = chatbot_with(True, "It costs ₹1,500.", [1])
    assert chatbot.ask("What does a call cost?") == DocumentAnswer(answer="It costs ₹1,500.", sources=[PRICE])
    assert llm.prompts[0].message == (
        "[1] pricing.pdf, page 1\nA video call costs ₹1,500\n\n"
        "[2] policies.pdf, page 2\nA refund takes 7 days\n\n"
        "Question: What does a call cost?"
    )


def test_it_uses_the_previous_question_to_understand_a_follow_up():
    chatbot, llm, search = chatbot_with(True, "₹800", [1])
    chatbot.ask("and for voice?", "What does a video call cost?")

    # It searches for both, and gives each passage to the model once.
    assert search.searches == [("What does a video call cost?\nand for voice?", 3), ("and for voice?", 2)]
    message = llm.prompts[0].message
    assert message.count(PRICE.text) == 1
    assert "Previous question: What does a video call cost?\nQuestion: and for voice?" in message


@pytest.mark.parametrize(
    ("found", "answer", "sources"),
    [(False, "", []), (True, "Paris", []), (True, "Paris", [0, 3, 99]), (True, " ", [1])],
)
def test_no_answer_when_the_model_found_nothing_or_names_no_real_source(found, answer, sources):
    chatbot, _, _ = chatbot_with(found, answer, sources)
    assert chatbot.ask("What is the capital of France?") == NOT_FOUND


def test_it_does_not_ask_the_model_when_no_documents_are_loaded():
    chatbot, llm, _ = chatbot_with(True, "Yes", [1], passages=[])
    assert chatbot.ask("Anything?") == NOT_FOUND
    assert llm.prompts == []


def test_the_model_gets_the_same_prompt_as_before():
    golden = Path(__file__).parent / "golden" / "prompts.json"
    old_prompt = json.loads(golden.read_text(encoding="utf-8"))["documents"]["prompt"]

    passage = Passage(document="2-pricing.pdf", page=1, text="A passage")
    chatbot, llm, _ = chatbot_with(False, "", [], passages=[passage])
    chatbot.ask("price?")
    assert llm.prompts[0].instructions == old_prompt["instructions"]
    assert llm.prompts[0].message == old_prompt["message"]
    assert llm.prompts[0].earlier == []
