import { OpenAiStyleClient } from "@creatorapp/ai";
import { env } from "../config/env.js";

// The language model, shared by the document chatbot and the calendar agent.
export const llm = new OpenAiStyleClient({ baseUrl: env.AI_BASE_URL, model: env.AI_MODEL, apiKey: env.AI_API_KEY });
