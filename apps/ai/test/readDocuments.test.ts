import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { readDocuments } from "../src/rag/readDocuments.js";

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "creatorapp-documents-"));
});
afterEach(() => rm(folder, { recursive: true }));

it("reads each page and keeps its document name and page number", async () => {
  await writeFile(join(folder, "rate-card.pdf"), makePdf([["Rate card", "30-minute call: 1500"], ["Refunds in 7 days"]]));

  expect(await readDocuments(folder)).toEqual({
    passages: [
      { document: "rate-card.pdf", page: 1, text: "Rate card\n30-minute call: 1500" },
      { document: "rate-card.pdf", page: 2, text: "Refunds in 7 days" },
    ],
    skipped: [],
  });
});

it("says which files it skipped, and still reads the others", async () => {
  await writeFile(join(folder, "broken.pdf"), "this is not a PDF");
  await writeFile(join(folder, "good.pdf"), makePdf([["Hello"]]));
  await writeFile(join(folder, "notes.txt"), "Hello");
  await writeFile(join(folder, "scan.pdf"), makePdf([[]]));

  const { passages, skipped } = await readDocuments(folder);
  expect(passages).toEqual([{ document: "good.pdf", page: 1, text: "Hello" }]);
  expect(skipped).toEqual([
    { document: "broken.pdf", reason: expect.stringContaining("Could not be read") },
    { document: "notes.txt", reason: "Not a PDF" },
    { document: "scan.pdf", reason: "No text found. It may be a scan" },
  ]);
});

// Writes a very small PDF. Each page is a list of lines.
function makePdf(pages: string[][]) {
  const pageIds = pages.map((_, i) => 4 + i * 2);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ...pages.flatMap((lines, i) => {
      const content = `BT /F1 12 Tf 72 720 Td ${lines.map((line) => `(${line}) Tj 0 -20 Td`).join(" ")} ET`;
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ];
    }),
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  return `${pdf}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}
