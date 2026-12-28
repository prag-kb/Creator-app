import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { OpenAiStyleClient } from "../src/model/OpenAiStyleClient.js";
import { ModelUnavailableError } from "../src/model/postJson.js";

const client = new OpenAiStyleClient({ baseUrl: "http://model.test/v1", model: "test-model", apiKey: "key" });
const schema = z.object({ answer: z.string() });
const ask = () => client.ask({ instructions: "Be short", message: "Hi" }, schema);

afterEach(() => vi.unstubAllGlobals());

function modelWrites(content: string) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ choices: [{ message: { content } }] }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

it("sends the rules, the message and the key, and returns the checked answer", async () => {
  const fetchMock = modelWrites('{"answer":"Hello"}');
  expect(await ask()).toEqual({ answer: "Hello" });

  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("http://model.test/v1/chat/completions");
  expect(request?.headers).toMatchObject({ Authorization: "Bearer key" });
  expect(JSON.parse(String(request?.body))).toMatchObject({
    model: "test-model",
    messages: [
      { role: "system", content: "Be short" },
      { role: "user", content: "Hi" },
    ],
  });
});

it("fails when the answer has the wrong format, or the model can't be reached", async () => {
  for (const content of ["Hello", '{"text":"Hello"}', ""]) {
    modelWrites(content);
    await expect(ask()).rejects.toThrow(ModelUnavailableError);
  }
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
  await expect(ask()).rejects.toThrow(ModelUnavailableError);
});
