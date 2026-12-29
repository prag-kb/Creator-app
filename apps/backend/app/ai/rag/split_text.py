import re

PASSAGE_MAX = 800  # characters, about 130 words
OVERLAP_MAX = 150
PAGE_NUMBER = re.compile("Page [0-9]+( of [0-9]+)?", re.IGNORECASE)  # a header or footer, not part of the text


def split_text(text: str) -> list[str]:
    """Splits the text of one page into short passages.

    Each passage starts with the last lines of the one before it, so a sentence on the border is not lost.
    """
    passages = []
    current = []
    new_lines = 0  # lines that are not in an earlier passage

    for line in to_lines(text):
        if new_lines > 0 and length_of([*current, line]) > PASSAGE_MAX:
            passages.append("\n".join(current))
            current = last_lines(current, room=PASSAGE_MAX - len(line) - 1)
            new_lines = 0
        current.append(line)
        new_lines += 1
    if new_lines > 0:
        passages.append("\n".join(current))
    return passages


def to_lines(text: str) -> list[str]:
    lines = []
    for raw_line in text.split("\n"):
        line = re.sub(r"\s+", " ", raw_line).strip()
        if line and not PAGE_NUMBER.fullmatch(line):
            lines.extend(cut_long_line(line))
    return lines


def cut_long_line(line: str) -> list[str]:
    """Some PDFs give a whole page as one line. This cuts it after a sentence, or else after a word."""
    pieces = []
    while len(line) > OVERLAP_MAX:
        start = line[:OVERLAP_MAX]
        end_of_sentence = start.rfind(". ") + 1  # 0 when there is none, because rfind gives -1
        end_of_word = start.rfind(" ")
        cut_at = end_of_sentence or end_of_word
        if cut_at <= 0:
            cut_at = OVERLAP_MAX
        pieces.append(line[:cut_at])
        line = line[cut_at:].strip()
    return [*pieces, line]


def last_lines(lines: list[str], room: int) -> list[str]:
    kept = []
    for line in reversed(lines):
        if length_of([line, *kept]) > min(OVERLAP_MAX, room):
            break
        kept.insert(0, line)
    return kept


def length_of(lines: list[str]) -> int:
    return len("\n".join(lines))
