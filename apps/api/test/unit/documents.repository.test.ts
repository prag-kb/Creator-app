import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "../../src/db/pool.js";
import { documentsRepository } from "../../src/modules/documents/documents.repository.js";
import { closeDb, resetDb } from "../helpers/db.js";

beforeEach(resetDb);
afterAll(closeDb);

// A 768-number embedding that is all zeros except for the first two numbers.
const embeddingOf = (first: number, second: number) => [first, second, ...Array<number>(766).fill(0)];

const price = { document: "pricing.pdf", page: 1, text: "A call costs ₹1,500" };
const refund = { document: "policies.pdf", page: 2, text: "A refund takes 7 days" };
const both = { document: "policies.pdf", page: 3, text: "A refund of the call price" };

describe("documents repository", () => {
  it("gives the closest passages first, up to the limit", async () => {
    await documentsRepository.replaceAll("model-a", [
      { ...price, embedding: embeddingOf(1, 0) },
      { ...refund, embedding: embeddingOf(0, 1) },
      { ...both, embedding: embeddingOf(1, 1) },
    ]);

    const found = await documentsRepository.findClosest("model-a", embeddingOf(0, 2), 2);
    expect(found).toEqual([
      { ...refund, similarity: 1 },
      { ...both, similarity: expect.closeTo(0.707, 3) },
    ]);
  });

  it("never compares embeddings from another model", async () => {
    await documentsRepository.replaceAll("model-a", [{ ...price, embedding: embeddingOf(1, 0) }]);
    expect(await documentsRepository.findClosest("model-b", embeddingOf(1, 0), 5)).toEqual([]);
  });

  it("replaces the old passages, and keeps them when the new ones can't be saved", async () => {
    await documentsRepository.replaceAll("model-a", [{ ...price, embedding: embeddingOf(1, 0) }]);
    await documentsRepository.replaceAll("model-a", [{ ...refund, embedding: embeddingOf(0, 1) }]);
    const savedTexts = () => query("SELECT text FROM document_passages");
    expect(await savedTexts()).toEqual([{ text: refund.text }]);

    await expect(documentsRepository.replaceAll("model-a", [{ ...price, embedding: [1, 2, 3] }])).rejects.toThrow(
      "expected 768 dimensions",
    );
    expect(await savedTexts()).toEqual([{ text: refund.text }]);
  });
});
