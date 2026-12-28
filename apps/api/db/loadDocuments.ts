import { fileURLToPath } from "node:url";
import { readDocuments } from "@creatorapp/ai";
import { pool } from "../src/db/pool.js";
import { documentSearch } from "../src/modules/documents/index.js";

// Reads the PDFs, embeds them and saves them. Run it again after changing a PDF.
async function main(): Promise<void> {
  const folder = fileURLToPath(new URL("../../ai/documents", import.meta.url));
  const { passages, skipped } = await readDocuments(folder);
  for (const { document, reason } of skipped) console.log(`Skipped ${document}: ${reason}`);
  if (passages.length === 0) throw new Error(`No passages found in ${folder}. Nothing was changed.`);

  console.log(`Embedding ${passages.length} passages. This can take a minute...`);
  await documentSearch.load(passages);
  console.log(`Saved ${passages.length} passages`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
