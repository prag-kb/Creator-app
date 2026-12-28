import { z } from "zod";
import type { LlmClient, Prompt } from "./LlmClient.js";
import { ModelUnavailableError, postJson } from "./postJson.js";

export type ModelSettings = { baseUrl: string; model: string; apiKey: string };

type ChatAnswer = { choices: { message: { content: string | null } }[] };

// Works with every service that copies OpenAI's request format, such as Ollama and Gemini.
export class OpenAiStyleClient implements LlmClient {
  constructor(private settings: ModelSettings) {}

  async ask<Answer>({ instructions, message }: Prompt, schema: z.ZodType<Answer>): Promise<Answer> {
    const { baseUrl, model, apiKey } = this.settings;
    const { choices } = await postJson<ChatAnswer>(
      `${baseUrl}/chat/completions`,
      {
        model,
        temperature: 0, // the most likely words each time, so answers change as little as possible
        max_tokens: 500,
        reasoning_effort: "none", // no long "thinking" before the answer
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: message },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(schema) },
        },
      },
      apiKey,
    );
    return readAnswer(choices[0]?.message.content ?? "", schema);
  }
}

// The model usually keeps to the schema, but its answer is still checked like any other input.
function readAnswer<Answer>(content: string, schema: z.ZodType<Answer>) {
  try {
    return schema.parse(JSON.parse(content));
  } catch (err) {
    throw new ModelUnavailableError("The AI model gave an answer in the wrong format", { cause: err });
  }
}
