import type { z } from "zod";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type Prompt = {
  instructions: string; // our rules for the model
  earlier?: ChatMessage[]; // the conversation before the message
  message: string; // what it should answer
};

export type ModelReply = { text: string; tokens: number };

// A language model: text in, text out. The app uses a real one and the tests use a fake one.
export interface LlmClient {
  // The model must answer in the shape of the schema, so our code can check the answer.
  // onReply gets the exact text the model wrote, and the tokens used by the question and the answer together.
  ask<Answer>(prompt: Prompt, schema: z.ZodType<Answer>, onReply?: (reply: ModelReply) => void): Promise<Answer>;
}
