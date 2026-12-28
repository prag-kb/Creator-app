import { DocumentSearch, OllamaEmbedder } from "@creatorapp/ai";
import { documentsRepository } from "./documents.repository.js";

// Dependency injection: the search is given its model and its storage here.
export const documentSearch = new DocumentSearch(new OllamaEmbedder(), documentsRepository);
