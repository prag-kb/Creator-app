import { fileURLToPath } from "node:url";
import { readDocuments } from "../src/rag/readDocuments.js";

// Prints how the PDFs in the documents folder are split.
const folder = fileURLToPath(new URL("../documents", import.meta.url));
const { passages, skipped } = await readDocuments(folder);

for (const { document, page, text } of passages) {
  console.log(`\n--- ${document}, page ${page} (${text.length} characters)\n${text}`);
}
for (const { document, reason } of skipped) console.log(`\nSkipped ${document}: ${reason}`);

const documentCount = new Set(passages.map((passage) => passage.document)).size;
console.log(`\n${documentCount} document(s), ${passages.length} passage(s)`);
if (documentCount === 0) console.log("Add PDF files to apps/ai/documents, then run this again.");
