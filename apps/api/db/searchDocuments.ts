import { pool } from "../src/db/pool.js";
import { documentSearch } from "../src/modules/documents/index.js";

// Shows the 5 closest passages: npm run documents:search -w api -- "your question"
async function main(): Promise<void> {
  const question = process.argv.slice(2).join(" ");
  if (!question) throw new Error('Add a question: npm run documents:search -w api -- "your question"');

  const passages = await documentSearch.search(question);
  if (passages.length === 0) console.log("No passages saved yet. Run: npm run documents:load -w api");
  for (const { document, page, similarity, text } of passages) {
    console.log(`\n--- ${similarity.toFixed(2)}  ${document}, page ${page}\n${text}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
