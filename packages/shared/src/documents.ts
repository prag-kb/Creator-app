import { z } from "zod";

export type DocumentSource = { document: string; page: number; text: string };

/** The answer is null when the documents don't cover the question. */
export type DocumentAnswer = { answer: string | null; sources: DocumentSource[] };

export const QUESTION_MAX = 300;

const question = z.string().trim().min(1).max(QUESTION_MAX);

// The question before it gives a short follow-up such as "and for voice?" its meaning.
export const questionSchema = z.object({ question, previousQuestion: question.optional() });

export type QuestionInput = z.infer<typeof questionSchema>;
