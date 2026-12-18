import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

describe("me route", () => {
  it("returns 401 without a session", async () => {
    const res = await newAgent().get("/api/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns the user with null profile and site for a fresh account", async () => {
    const agent = newAgent();
    await register(agent);
    const res = await agent.get("/api/me");
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("aanya@example.com");
    expect(res.body.user.phone).toBeNull();
    expect(res.body.profile).toBeNull();
    expect(res.body.site).toBeNull();
  });
});
