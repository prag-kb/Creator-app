import { z } from "zod";
import type { LlmClient, ModelReply, Prompt } from "./LlmClient.js";
import { postJson, WrongFormatError } from "./postJson.js";

export type ModelSettings = { baseUrl: string; model: string; apiKey: string };

type ChatAnswer = {
  choices: { message: { content: string | null } }[];
  usage?: { total_tokens: number };
};

// Works with every service that copies OpenAI's request format, such as Ollama and Gemini.
export class OpenAiStyleClient implements LlmClient {
  constructor(private settings: ModelSettings) {}

  async ask<Answer>(
    { instructions, earlier = [], message }: Prompt,
    schema: z.ZodType<Answer>,
    onReply?: (reply: ModelReply) => void,
  ): Promise<Answer> {
    const { baseUrl, model, apiKey } = this.settings;
    const { choices, usage } = await postJson<ChatAnswer>(
      `${baseUrl}/chat/completions`,
      {
        model,
        temperature: 0, // the most likely words each time, so answers change as little as possible
        max_tokens: 500,
        reasoning_effort: "none", // no long "thinking" before the answer
        messages: [
          { role: "system", content: instructions },
          ...earlier,
          { role: "user", content: message },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(schema, { io: "input" }) },
        },
      },
      apiKey,
    );
    const text = choices[0]?.message.content ?? "";
    onReply?.({ text, tokens: usage?.total_tokens ?? 0 });
    return readAnswer(text, schema);
  }
}

// The model usually keeps to the schema, but its answer is still checked like any other input.
function readAnswer<Answer>(content: string, schema: z.ZodType<Answer>) {
  try {
    return schema.parse(JSON.parse(content));
  } catch (err) {
    const problem = err instanceof z.ZodError ? z.prettifyError(err) : "It is not complete JSON";
    throw new WrongFormatError(`The AI model gave an answer in the wrong format. ${problem}`, { cause: err });
  }
}
