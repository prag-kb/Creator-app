import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { extractText } from "unpdf";
import { splitText } from "./splitText.js";

// The document and page are kept with every passage, because the chatbot names them in its answer.
export type Passage = { document: string; page: number; text: string };

export type DocumentsResult = {
  passages: Passage[];
  skipped: { document: string; reason: string }[];
};

export async function readDocuments(folder: string): Promise<DocumentsResult> {
  const result: DocumentsResult = { passages: [], skipped: [] };
  const files = (await readdir(folder)).filter((name) => !name.startsWith(".")).sort();

  for (const document of files) {
    if (!document.toLowerCase().endsWith(".pdf")) {
      result.skipped.push({ document, reason: "Not a PDF" });
      continue;
    }
    try {
      const passages = await readPdf(join(folder, document), document);
      if (passages.length === 0) result.skipped.push({ document, reason: "No text found. It may be a scan" });
      result.passages.push(...passages);
    } catch (err) {
      result.skipped.push({ document, reason: `Could not be read: ${err instanceof Error ? err.message : err}` });
    }
  }
  return result;
}

async function readPdf(path: string, document: string): Promise<Passage[]> {
  const { text: pages } = await extractText(new Uint8Array(await readFile(path)));
  return pages.flatMap((pageText, index) => splitText(pageText).map((text) => ({ document, page: index + 1, text })));
}
