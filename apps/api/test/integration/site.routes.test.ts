import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

describe("site routes", () => {
  it("PATCH ok shows up on /api/me.site", async () => {
    const agent = newAgent();
    await register(agent);
    const res = await agent.patch("/api/site").send({ colorId: "orange", fontId: "figtree" });
    expect(res.status).toBe(200);
    const me = await agent.get("/api/me");
    expect(me.body.site).toEqual({ colorId: "orange", fontId: "figtree" });
  });

  it("an invalid colour returns 400 VALIDATION_FAILED", async () => {
    const agent = newAgent();
    await register(agent);
    const res = await agent.patch("/api/site").send({ colorId: "teal", fontId: "geist" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("PATCH needs auth", async () => {
    const res = await newAgent().patch("/api/site").send({ colorId: "red", fontId: "geist" });
    expect(res.status).toBe(401);
  });
});
