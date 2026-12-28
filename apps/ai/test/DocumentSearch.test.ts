import { beforeEach, expect, it } from "vitest";
import type { Embedder } from "../src/model/Embedder.js";
import { DocumentSearch, type EmbeddedPassage, type PassageStore } from "../src/rag/DocumentSearch.js";

// Counts two words, so "closest" is easy to predict. No real model is called.
const countWords = (text: string) => [text.split("call").length - 1, text.split("refund").length - 1];

const fakeEmbedder: Embedder = {
  model: "fake",
  embedPassages: async (texts) => texts.map(countWords),
  embedQuestion: async (question) => countWords(question),
};

class FakeStore implements PassageStore {
  saved: EmbeddedPassage[] = [];
  model = "";

  async replaceAll(model: string, passages: EmbeddedPassage[]) {
    this.model = model;
    this.saved = passages;
  }

  async findClosest(model: string, question: number[], limit: number) {
    if (model !== this.model) return [];
    return this.saved
      .map(({ embedding, ...passage }) => ({
        ...passage,
        similarity: embedding[0] * question[0] + embedding[1] * question[1],
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }
}

const price = { document: "pricing.pdf", page: 1, text: "A call costs 1500" };
const refund = { document: "policies.pdf", page: 2, text: "A refund takes 7 days" };
let store: FakeStore;
let search: DocumentSearch;

beforeEach(() => {
  store = new FakeStore();
  search = new DocumentSearch(fakeEmbedder, store);
});

it("finds the closest passage, with its document and page", async () => {
  await search.load([price, refund]);
  expect(await search.search("How do I get a refund?", 1)).toEqual([{ ...refund, similarity: 1 }]);
});

it("replaces the old passages when the documents are loaded again", async () => {
  await search.load([price, refund]);
  await search.load([price]);
  expect(store.saved).toEqual([{ ...price, embedding: [1, 0] }]);
});
