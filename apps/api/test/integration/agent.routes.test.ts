import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { query } from "../../src/db/pool.js";
import { istDateString } from "../../src/lib/istTime.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";
import { closeDb, resetDb } from "../helpers/db.js";

const day = istDateString(new Date(), 20);
const addShoot = { tool: "create_event", input: { title: "Shoot", type: "shoot", date: day, start: "15:00" } };
const answer = (text: string) => ({ tool: "answer", input: { text } });

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(closeDb);

// Stands in for Ollama: takes these steps in turn. Everything else in the chain is real.
function modelTakes(...steps: object[]) {
  const fetchMock = vi.fn(async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(steps.shift()) } }], usage: { total_tokens: 50 } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function modelIsOff() {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
}

async function signedIn(email?: string) {
  const agent = newAgent();
  await register(agent, email);
  return agent;
}

const ask = (agent: ReturnType<typeof newAgent>, message = "Add a shoot at 3 PM") =>
  agent.post("/api/agent/requests").send({ message });
const runs = () => query("SELECT status, rounds, tokens FROM agent_runs ORDER BY id");

it("needs a session and a message, and does not call the model without them", async () => {
  const fetchMock = modelTakes();
  expect((await ask(newAgent())).status).toBe(401);
  const agent = await signedIn();
  expect((await ask(agent, " ")).status).toBe(400);
  expect((await ask(agent, "a".repeat(301))).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("adds an event of one hour, reports it, and Undo removes it", async () => {
  modelTakes(addShoot, answer("I added your shoot."));
  const agent = await signedIn();
  const { status, body } = await ask(agent);
  expect(status).toBe(200);
  const after = {
    startsAt: new Date(`${day}T15:00:00+05:30`).toISOString(),
    endsAt: new Date(`${day}T16:00:00+05:30`).toISOString(),
  };
  expect(body).toEqual({
    requestId: expect.any(String),
    reply: "I added your shoot.",
    changes: [{ kind: "event", title: "Shoot", before: null, after }],
    clashes: [],
    confirmations: [],
  });
  expect(await runs()).toEqual([{ status: "finished", rounds: 2, tokens: 100 }]);

  expect((await agent.post(`/api/agent/requests/${body.requestId}/undo`)).status).toBe(200);
  expect((await agent.get("/api/events")).body.events).toEqual([]);
});

it("flags a clash, and shows one line for an event that changed twice", async () => {
  const agent = await signedIn();
  modelTakes(addShoot, answer("Added."));
  await ask(agent);

  const list = { tool: "list_schedule", input: { from: day, to: day } };
  modelTakes(
    list,
    { tool: "move_event", input: { name: "event-1", date: day, start: "10:00" } },
    { tool: "create_event", input: { ...addShoot.input, title: "Dentist", start: "10:30" } },
    { tool: "move_event", input: { name: "event-1", date: day, start: "10:15" } },
    { tool: "cancel", input: { name: "event-1" } },
    answer("Done."),
  );
  const { body } = await ask(agent);
  const at = (time: string) => expect.objectContaining({ startsAt: new Date(`${day}T${time}:00+05:30`).toISOString() });
  expect(body.changes).toEqual([
    { kind: "event", title: "Shoot", before: at("15:00"), after: at("10:15") },
    { kind: "event", title: "Dentist", before: null, after: at("10:30") },
  ]);
  expect(body.clashes).toMatchObject([{ title: "Shoot", withTitle: "Dentist" }]);
  expect(body.confirmations).toMatchObject([{ action: "delete_event", title: "Shoot" }]);
  expect((await agent.get("/api/events")).body.events).toHaveLength(2); // nothing is deleted before the Yes
});

it("does not count a request when the model is off", async () => {
  modelIsOff();
  const response = await ask(await signedIn());
  expect([response.status, response.body.error.code]).toEqual([503, "AI_UNAVAILABLE"]);
  expect(await runs()).toEqual([{ status: "failed", rounds: null, tokens: null }]);
});

it("allows 20 requests a day for each account", async () => {
  const agent = await signedIn();
  await query("INSERT INTO agent_runs (creator_id, status) SELECT id, 'finished' FROM users, generate_series(1, 19)");
  await query("INSERT INTO agent_runs (creator_id, status) SELECT id, 'failed' FROM users");
  await query("INSERT INTO agent_runs (creator_id, started_at) SELECT id, now() - interval '1 day' FROM users");

  // Two at once, but only one place is left.
  modelTakes(answer("Hi."), answer("Hi."));
  const both = await Promise.all([ask(agent), ask(agent)]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 429]);
  expect(both.find(({ status }) => status === 429)?.body.error.message).toContain("20 requests for today");

  modelTakes(answer("Hi."));
  expect((await ask(await signedIn("other@example.com"))).status).toBe(200);
});
