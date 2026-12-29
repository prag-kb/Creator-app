from dataclasses import dataclass


@dataclass
class CoveredQuestion:
    question: str
    passage_has: str  # words from the passage that holds the answer
    answer_has: list[str]  # what a right answer must contain
    previous_question: str | None = None


# Update these when a PDF changes.
COVERED_QUESTIONS = [
    CoveredQuestion(
        "What do I charge for a 30-minute video call?",
        passage_has="₹1,500 for a 30-minute",
        answer_has=["1,500"],
    ),
    CoveredQuestion(
        "Can a fan get their money back if they cancel?",
        passage_has="If a fan cancels at least 24 hours",
        answer_has=["24 hours"],
    ),
    CoveredQuestion(
        "What does Ananya charge for a 45-minute video call?",
        passage_has="does not offer 45-minute calls",
        answer_has=["not"],
    ),
    CoveredQuestion(
        "How much would a brand pay for a reel in 3 days?",
        passage_has="A rush fee of 25 percent",
        answer_has=["15,000"],
    ),
    CoveredQuestion(
        "Which languages does Ananya speak?",
        passage_has="speaks English and Hindi",
        answer_has=["English", "Hindi"],
    ),
    CoveredQuestion(
        "How long does a reel take to deliver?",
        passage_has="delivers a reel within 7 days",
        answer_has=["7 days"],
    ),
    CoveredQuestion(
        "Can a brand use my content in paid ads?",
        passage_has="in paid ads costs an extra 20 percent",
        answer_has=["20"],
    ),
    # Follow-ups, which need the question before them.
    CoveredQuestion(
        "least amount?",
        previous_question="price?",
        passage_has="The cheapest call is",
        answer_has=["800"],
    ),
    CoveredQuestion(
        "and for voice?",
        previous_question="What do I charge for a 30-minute video call?",
        passage_has="₹1,300 for a 30-minute voice",
        answer_has=["1,300"],
    ),
    CoveredQuestion(
        "What is my refund policy?",
        previous_question="price?",
        passage_has="If a fan cancels at least 24 hours",
        answer_has=["24 hours"],
    ),
]

# The right answer to these is "I couldn't find that".
UNCOVERED_QUESTIONS = ["Does Ananya own a car?", "How do I bake bread?", "What is the capital of France?"]
