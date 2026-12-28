import { pool } from "../src/db/pool.js";
import { documentChatbot } from "../src/modules/documents/index.js";

// Asks the chatbot: npm run documents:ask -w api -- "your question"
async function main(): Promise<void> {
  const question = process.argv.slice(2).join(" ");
  if (!question) throw new Error('Add a question: npm run documents:ask -w api -- "your question"');

  const start = Date.now();
  const { answer, sources } = await documentChatbot.ask(question);
  console.log(`\n${answer ?? "I couldn't find that in the documents."}`);
  for (const { document, page } of sources) console.log(`Source: ${document}, page ${page}`);
  console.log(`(${Math.round((Date.now() - start) / 1000)} seconds)`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
