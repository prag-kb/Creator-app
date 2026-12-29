import { DocumentChatbot, DocumentSearch, OllamaEmbedder } from "@creatorapp/ai";
import { env } from "../../config/env.js";
import { llm } from "../../lib/llm.js";
import { documentsRepository } from "./documents.repository.js";

// Dependency injection: the search and the chatbot are given their models and their storage here.
export const documentSearch = new DocumentSearch(new OllamaEmbedder(env.AI_BASE_URL), documentsRepository);

export const documentChatbot = new DocumentChatbot(documentSearch, llm);
