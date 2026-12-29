from pathlib import Path

from creatorapp_ai.rag.read_documents import Passage, SkippedFile, read_documents


def test_it_reads_each_page_and_keeps_its_document_name_and_page_number(tmp_path):
    pdf = make_pdf([["Rate card", "30-minute call: 1500"], ["Refunds in 7 days"]])
    (tmp_path / "rate-card.pdf").write_bytes(pdf)

    result = read_documents(tmp_path)
    assert result.passages == [
        Passage(document="rate-card.pdf", page=1, text="Rate card\n30-minute call: 1500"),
        Passage(document="rate-card.pdf", page=2, text="Refunds in 7 days"),
    ]
    assert result.skipped == []


def test_it_says_which_files_it_skipped_and_still_reads_the_others(tmp_path):
    (tmp_path / ".hidden").write_text("Hello")
    (tmp_path / "broken.pdf").write_text("this is not a PDF")
    (tmp_path / "good.pdf").write_bytes(make_pdf([["Hello"]]))
    (tmp_path / "notes.txt").write_text("Hello")
    (tmp_path / "scan.pdf").write_bytes(make_pdf([[]]))

    result = read_documents(tmp_path)
    assert result.passages == [Passage(document="good.pdf", page=1, text="Hello")]
    broken, *others = result.skipped
    assert broken.document == "broken.pdf"
    assert broken.reason.startswith("Could not be read: ")
    assert others == [
        SkippedFile(document="notes.txt", reason="Not a PDF"),
        SkippedFile(document="scan.pdf", reason="No text found. It may be a scan"),
    ]


def make_pdf(pages: list[list[str]]) -> bytes:
    """Writes a very small PDF. Each page is a list of lines."""
    page_ids = [4 + i * 2 for i in range(len(pages))]
    kids = " ".join(f"{page_id} 0 R" for page_id in page_ids)
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        f"<< /Type /Pages /Count {len(pages)} /Kids [{kids}] >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    for page_id, lines in zip(page_ids, pages, strict=True):
        text = " ".join(f"({line}) Tj 0 -20 Td" for line in lines)
        content = f"BT /F1 12 Tf 72 720 Td {text} ET"
        objects.append(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]"
            f" /Resources << /Font << /F1 3 0 R >> >> /Contents {page_id + 1} 0 R >>"
        )
        objects.append(f"<< /Length {len(content)} >>\nstream\n{content}\nendstream")

    pdf = "%PDF-1.4\n"
    offsets = []
    for number, item in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf += f"{number} 0 obj\n{item}\nendobj\n"
    xref = len(pdf)
    pdf += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n"
    pdf += "".join(f"{offset:010} 00000 n \n" for offset in offsets)
    pdf += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF"
    return pdf.encode("ascii")


def test_our_own_documents_give_the_same_passages_as_the_old_library():
    result = read_documents(Path(__file__).parent.parent / "documents")
    assert result.skipped == []
    assert len(result.passages) == 62  # as many as the old API saved. Update it when a PDF changes.

    [hours] = [passage.text for passage in result.passages if "Monday: 10:00 AM" in passage.text]
    assert "\n• Monday: 10:00 AM to 1:00 PM" in hours
