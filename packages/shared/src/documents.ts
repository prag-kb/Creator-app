import { z } from "zod";

export type DocumentSource = { document: string; page: number; text: string };

/** The answer is null when the documents don't cover the question. */
export type DocumentAnswer = { answer: string | null; sources: DocumentSource[] };

export const QUESTION_MAX = 300;

export const questionSchema = z.object({ question: z.string().trim().min(1).max(QUESTION_MAX) });
