import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

describe("error responses", () => {
  it("unknown route returns 404 NOT_FOUND with the standard body", async () => {
    const res = await newAgent().get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: "NOT_FOUND", message: expect.any(String) } });
  });

  it("malformed JSON returns 400 VALIDATION_FAILED", async () => {
    const res = await newAgent()
      .post("/api/auth/lookup")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("a body over 100kb returns 413 VALIDATION_FAILED", async () => {
    const res = await newAgent()
      .post("/api/auth/lookup")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a@example.com", pad: "x".repeat(150 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("no error response body contains a stack", async () => {
    const agent = newAgent();
    const responses = [
      await agent.get("/api/nope"),
      await agent.post("/api/auth/lookup").set("Content-Type", "application/json").send("{bad"),
      await agent.post("/api/auth/lookup").send({ email: "not-an-email" }),
      await agent.get("/api/me"),
      await agent.post("/api/auth/login").send({ email: "x@example.com", password: "Wrong@1234" }),
    ];
    for (const res of responses) {
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.text).not.toContain("stack");
      expect(Object.keys(res.body)).toEqual(["error"]);
    }
  });
});
