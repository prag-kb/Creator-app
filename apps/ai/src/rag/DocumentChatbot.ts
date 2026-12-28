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
If a passage says that something is not offered or not allowed, that is the answer: say so.
If the passages do not contain the answer, set "found" to false, "answer" to "" and "sources" to [].
If the question is short, use the previous question to understand it.
If the question is general, such as "price?" or "refund policy?", give the main facts: the actual prices, or the rule that applies most often.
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

  // A follow-up such as "and for voice?" only makes sense with the question before it.
  async ask(question: string, previousQuestion?: string): Promise<DocumentAnswer> {
    const passages = await this.findPassages(question, previousQuestion);
    if (passages.length === 0) return NOT_FOUND;

    const previous = previousQuestion ? `Previous question: ${previousQuestion}\n` : "";
    const message = `${numberPassages(passages)}\n\n${previous}Question: ${question}`;
    const { found, answer, sources } = await this.llm.ask({ instructions: INSTRUCTIONS, message }, modelAnswerSchema);

    // The model only gives numbers, and we look them up. So it can't invent a document or a page,
    // and an answer without a real source is not shown.
    const cited = passages.filter((_, index) => sources.includes(index + 1));
    if (!found || answer.trim() === "" || cited.length === 0) return NOT_FOUND;
    return { answer: answer.trim(), sources: cited.map(({ document, page, text }) => ({ document, page, text })) };
  }

  // The question may continue the previous one or change the subject, so this searches for both.
  async findPassages(question: string, previousQuestion?: string) {
    if (!previousQuestion) return this.search.search(question, 5);
    const together = await this.search.search(`${previousQuestion}\n${question}`, 3);
    const alone = await this.search.search(question, 2);
    const isNew = (passage: FoundPassage) => together.every(({ text }) => text !== passage.text);
    return [...together, ...alone.filter(isNew)];
  }
}

function numberPassages(passages: FoundPassage[]) {
  return passages.map(({ document, page, text }, i) => `[${i + 1}] ${document}, page ${page}\n${text}`).join("\n\n");
}
