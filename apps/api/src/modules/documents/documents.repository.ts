import type { FoundPassage, PassageStore } from "@creatorapp/ai";
import { query, withTransaction } from "../../db/pool.js";

export const documentsRepository: PassageStore = {
  // One transaction, so the chatbot never sees a half-loaded set.
  async replaceAll(model, passages) {
    await withTransaction(async (client) => {
      await query("DELETE FROM document_passages", [], client);
      for (const { document, page, text, embedding } of passages) {
        await query(
          "INSERT INTO document_passages (document, page, text, model, embedding) VALUES ($1, $2, $3, $4, $5)",
          [document, page, text, model, toVector(embedding)],
          client,
        );
      }
    });
  },

  // <=> is the distance between two meanings: 0 is the same. 1 minus it gives the similarity.
  async findClosest(model, embedding, limit) {
    return query<FoundPassage>(
      `SELECT document, page, text, 1 - (embedding <=> $2) AS similarity
       FROM document_passages
       WHERE model = $1
       ORDER BY embedding <=> $2
       LIMIT $3`,
      [model, toVector(embedding), limit],
    );
  },
};

// pgvector reads a vector from text such as "[0.1,0.2]".
function toVector(embedding: number[]) {
  return JSON.stringify(embedding);
}
