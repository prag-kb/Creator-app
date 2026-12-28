import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentsRepository } from "../../src/modules/documents/documents.repository.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";
import { closeDb, resetDb } from "../helpers/db.js";

const embedding = [1, ...Array<number>(767).fill(0)];
const price = { document: "pricing.pdf", page: 1, text: "A video call costs ₹1,500" };

beforeEach(async () => {
  await resetDb();
  resetLimiters();
  await documentsRepository.replaceAll("nomic-embed-text", [{ ...price, embedding }]);
});
afterEach(() => vi.unstubAllGlobals());
afterAll(closeDb);

// Stands in for Ollama, so everything else in the chain is real.
function modelAnswers(answer: { found: boolean; answer: string; sources: number[] }) {
  const fetchMock = vi.fn(async (url: string) =>
    Response.json(
      url.endsWith("/embeddings")
        ? { data: [{ embedding }] }
        : { choices: [{ message: { content: JSON.stringify(answer) } }] },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function signedIn() {
  const agent = newAgent();
  await register(agent);
  return agent;
}

const ask = (agent: ReturnType<typeof newAgent>, question = "What does a call cost?") =>
  agent.post("/api/documents/ask").send({ question });

describe("POST /api/documents/ask", () => {
  it("needs a session and a question, and does not call the model without them", async () => {
    const fetchMock = modelAnswers({ found: true, answer: "Yes", sources: [1] });
    expect((await ask(newAgent())).status).toBe(401);

    const agent = await signedIn();
    expect((await ask(agent, "  ")).status).toBe(400);
    expect((await ask(agent, "a".repeat(301))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers with the source", async () => {
    modelAnswers({ found: true, answer: "It costs ₹1,500.", sources: [1] });
    const response = await ask(await signedIn());
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ answer: "It costs ₹1,500.", sources: [price] });
  });

  it("says when nothing was found", async () => {
    modelAnswers({ found: false, answer: "", sources: [] });
    expect((await ask(await signedIn())).body).toEqual({ answer: null, sources: [] });
  });

  it("gives a clear error when the model is off", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    const response = await ask(await signedIn());
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
  });

  it("allows 10 questions a minute", async () => {
    modelAnswers({ found: false, answer: "", sources: [] });
    const agent = await signedIn();
    for (let i = 0; i < 10; i++) expect((await ask(agent)).status).toBe(200);
    expect((await ask(agent)).status).toBe(429);
  });
});
