import { DocumentChatbot, DocumentSearch, OllamaEmbedder, OpenAiStyleClient } from "@creatorapp/ai";
import { env } from "../../config/env.js";
import { documentsRepository } from "./documents.repository.js";

// Dependency injection: the search and the chatbot are given their models and their storage here.
export const documentSearch = new DocumentSearch(new OllamaEmbedder(env.AI_BASE_URL), documentsRepository);

const llm = new OpenAiStyleClient({ baseUrl: env.AI_BASE_URL, model: env.AI_MODEL, apiKey: env.AI_API_KEY });
export const documentChatbot = new DocumentChatbot(documentSearch, llm);
