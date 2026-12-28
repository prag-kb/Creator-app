import { z } from "zod";
import type { LlmClient } from "../model/LlmClient.js";
import type { DocumentSearch, FoundPassage } from "./DocumentSearch.js";
import type { Passage } from "./readDocuments.js";

// The answer is null when the documents don't cover the question.
export type DocumentAnswer = { answer: string | null; sources: Passage[] };

const NOT_FOUND: DocumentAnswer = { answer: null, sources: [] };

const INSTRUCTIONS = `You answer questions about the creator Ananya Kapoor, using only the numbered passages.
"answer" is a short, direct answer in one to three full sentences. Do not write passage numbers in it.
"sources" lists the numbers of the passages that contain the answer.
If the passages do not contain the answer, set "found" to false, "answer" to "" and "sources" to [].
Never use anything you know from outside the passages.`;

const modelAnswerSchema = z.object({
  found: z.boolean(),
  answer: z.string(),
  sources: z.array(z.int()),
});

export class DocumentChatbot {
  constructor(
    private search: Pick<DocumentSearch, "search">,
    private llm: LlmClient,
  ) {}

  async ask(question: string): Promise<DocumentAnswer> {
    const passages = await this.search.search(question);
    if (passages.length === 0) return NOT_FOUND;

    const message = `${numberPassages(passages)}\n\nQuestion: ${question}`;
    const { found, answer, sources } = await this.llm.ask({ instructions: INSTRUCTIONS, message }, modelAnswerSchema);

    // The model only gives numbers, and we look them up. So it can't invent a document or a page,
    // and an answer without a real source is not shown.
    const cited = passages.filter((_, index) => sources.includes(index + 1));
    if (!found || answer.trim() === "" || cited.length === 0) return NOT_FOUND;
    return { answer: answer.trim(), sources: cited.map(({ document, page, text }) => ({ document, page, text })) };
  }
}

function numberPassages(passages: FoundPassage[]) {
  return passages.map(({ document, page, text }, i) => `[${i + 1}] ${document}, page ${page}\n${text}`).join("\n\n");
}
