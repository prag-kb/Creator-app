import type { z } from "zod";

export type Prompt = {
  instructions: string; // our rules for the model
  message: string; // what it should answer
};

// A language model: text in, text out. The app uses a real one and the tests use a fake one.
export interface LlmClient {
  // The model must answer in the shape of the schema, so our code can check the answer.
  ask<Answer>(prompt: Prompt, schema: z.ZodType<Answer>): Promise<Answer>;
}
