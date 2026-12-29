from creatorapp_ai.quality.check_answer import has_right_passage, is_right_answer
from creatorapp_ai.quality.questions import CoveredQuestion
from creatorapp_ai.rag.document_chatbot import DocumentAnswer
from creatorapp_ai.rag.read_documents import Passage

EXPECTED = CoveredQuestion("Price?", passage_has="₹1,500 for a call", answer_has=["1,500", "Call"])
RIGHT = Passage(document="pricing.pdf", page=1, text="She charges ₹1,500 for\na call")
WRONG = Passage(document="policies.pdf", page=1, text="Refunds take 7 days")


def test_it_finds_the_passage_even_when_a_line_ends_in_the_middle():
    assert has_right_passage([WRONG, RIGHT], EXPECTED)
    assert not has_right_passage([WRONG], EXPECTED)


def test_it_needs_the_right_words_and_the_right_source():
    assert is_right_answer(DocumentAnswer("A call costs ₹1,500.", [RIGHT]), EXPECTED)
    assert not is_right_answer(DocumentAnswer("A call costs ₹900.", [RIGHT]), EXPECTED)
    assert not is_right_answer(DocumentAnswer("A call costs ₹1,500.", [WRONG]), EXPECTED)
    assert not is_right_answer(DocumentAnswer(None, []), EXPECTED)
