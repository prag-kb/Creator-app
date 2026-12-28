import type { Embedder } from "../model/Embedder.js";
import type { Passage } from "./readDocuments.js";

export type EmbeddedPassage = Passage & { embedding: number[] };
export type FoundPassage = Passage & { similarity: number }; // 1 is the same meaning, 0 is unrelated

// What the search needs from its storage. The API passes in one that uses PostgreSQL.
export interface PassageStore {
  replaceAll(model: string, passages: EmbeddedPassage[]): Promise<void>;
  findClosest(model: string, embedding: number[], limit: number): Promise<FoundPassage[]>;
}

export class DocumentSearch {
  constructor(
    private embedder: Embedder,
    private store: PassageStore,
  ) {}

  // Replaces everything, so a passage from a deleted or changed PDF can't stay behind.
  async load(passages: Passage[]) {
    const embeddings = await this.embedder.embedPassages(passages.map((passage) => passage.text));
    const embedded = passages.map((passage, index) => ({ ...passage, embedding: embeddings[index] }));
    await this.store.replaceAll(this.embedder.model, embedded);
  }

  async search(question: string, limit = 5) {
    const embedding = await this.embedder.embedQuestion(question);
    return this.store.findClosest(this.embedder.model, embedding, limit);
  }
}
