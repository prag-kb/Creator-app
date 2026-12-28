import { COVERED_QUESTIONS, hasRightPassage, isRightAnswer, UNCOVERED_QUESTIONS } from "@creatorapp/ai";
import { pool } from "../src/db/pool.js";
import { documentChatbot } from "../src/modules/documents/index.js";

const NEEDED = 9; // out of the 10 covered questions

// Scores the search, which takes seconds: npm run documents:test -w api
// Scores the real model's answers too, which takes minutes: npm run documents:test -w api -- --answers
async function main(): Promise<void> {
  const isSearchGood = await testSearch();
  const areAnswersGood = process.argv.includes("--answers") ? await testAnswers() : true;
  if (!isSearchGood || !areAnswersGood) process.exitCode = 1;
}

async function testSearch() {
  console.log("Search: is the right passage found?");
  let right = 0;
  for (const expected of COVERED_QUESTIONS) {
    const passages = await documentChatbot.findPassages(expected.question, expected.previousQuestion);
    if (report(hasRightPassage(passages, expected), expected.question)) right++;
  }
  console.log(`${right} of ${COVERED_QUESTIONS.length} (needs ${NEEDED})\n`);
  return right >= NEEDED;
}

async function testAnswers() {
  console.log("Answers: right words and right source?");
  let right = 0;
  for (const expected of COVERED_QUESTIONS) {
    const { result, note } = await ask(expected.question, expected.previousQuestion);
    if (report(result !== null && isRightAnswer(result, expected), expected.question, note)) right++;
  }
  console.log(`${right} of ${COVERED_QUESTIONS.length} (needs ${NEEDED})\n`);

  console.log("Not in the documents: does it say so?");
  let refused = 0;
  for (const question of UNCOVERED_QUESTIONS) {
    const { result, note } = await ask(question);
    if (report(result?.answer === null, question, note)) refused++;
  }
  console.log(`${refused} of ${UNCOVERED_QUESTIONS.length} (needs all)`);
  return right >= NEEDED && refused === UNCOVERED_QUESTIONS.length;
}

// A failed request counts as a wrong answer, and the test goes on.
async function ask(question: string, previousQuestion?: string) {
  const start = Date.now();
  const seconds = () => `${Math.round((Date.now() - start) / 1000)}s`;
  try {
    const result = await documentChatbot.ask(question, previousQuestion);
    return { result, note: `${seconds()}: ${result.answer ?? "I couldn't find that"}` };
  } catch (err) {
    return { result: null, note: `${seconds()}: ${err}` };
  }
}

function report(isRight: boolean, question: string, note = "") {
  console.log(`  ${isRight ? "right" : "WRONG"}  ${question}${note && `\n         ${note}`}`);
  return isRight;
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
