from creatorapp_ai.rag.split_text import PASSAGE_MAX, split_text


def test_a_short_page_stays_one_passage_with_tidy_spaces():
    assert split_text("Rate card\n\n  30-minute   call: 1,500 \n") == ["Rate card\n30-minute call: 1,500"]


def test_it_leaves_out_the_page_number_line():
    text = "Page 1\nRate card\nSee Page 2 for refunds\nPage 1 of 3"
    assert split_text(text) == ["Rate card\nSee Page 2 for refunds"]


def test_a_page_without_text_gives_nothing():
    assert split_text(" \n \n") == []


def test_a_long_page_is_split_and_repeats_the_border_and_loses_no_line():
    lines = [f"Line {i} says something about the price of a call." for i in range(40)]
    passages = [passage.split("\n") for passage in split_text("\n".join(lines))]

    assert len(passages) > 1
    assert all(len("\n".join(passage)) <= PASSAGE_MAX for passage in passages)
    assert all(any(line in passage for passage in passages) for line in lines)
    assert passages[1][0] in passages[0]


def test_a_page_that_is_one_long_line_is_split_with_or_without_spaces():
    sentences = ("The fee is due in seven days. " * 60).strip()
    lines = "\n".join(split_text(sentences)).split("\n")
    assert all(line.endswith("days.") for line in lines)

    for text in (sentences, "x" * 2000):
        passages = split_text(text)
        assert len(passages) > 1
        assert all(len(passage) <= PASSAGE_MAX for passage in passages)
