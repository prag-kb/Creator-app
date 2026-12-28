import { afterEach, expect, it, vi } from "vitest";
import { OllamaEmbedder } from "../src/model/OllamaEmbedder.js";

function answerWith(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return () => JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).input;
}

afterEach(() => vi.unstubAllGlobals());

it("marks passages and questions differently", async () => {
  let sentInput = answerWith({ data: [{ embedding: [1] }, { embedding: [2] }] });
  expect(await new OllamaEmbedder().embedPassages(["a", "b"])).toEqual([[1], [2]]);
  expect(sentInput()).toEqual(["search_document: a", "search_document: b"]);

  sentInput = answerWith({ data: [{ embedding: [3] }] });
  expect(await new OllamaEmbedder().embedQuestion("c")).toEqual([3]);
  expect(sentInput()).toEqual(["search_query: c"]);
});

it("fails clearly when Ollama has a problem or an embedding is missing", async () => {
  answerWith({ error: "model not found" }, 404);
  await expect(new OllamaEmbedder().embedQuestion("c")).rejects.toThrow("The AI model answered 404");

  answerWith({ data: [{ embedding: [1] }] });
  await expect(new OllamaEmbedder().embedPassages(["a", "b"])).rejects.toThrow("one embedding for each text");
});
