import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "../../src/db/pool.js";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

describe("auth routes", () => {
  it("lookup reports an unknown email as not existing", async () => {
    const res = await newAgent().post("/api/auth/lookup").send({ email: "nobody@example.com" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ email: "nobody@example.com", exists: false });
  });

  it("lookup reports a registered email as existing", async () => {
    await register(newAgent());
    const res = await newAgent().post("/api/auth/lookup").send({ email: "aanya@example.com" });
    expect(res.status).toBe(200);
    expect(res.body.exists).toBe(true);
  });

  it("register returns 201 and sets an HttpOnly creatorapp_session cookie with SameSite=Lax", async () => {
    const res = await register(newAgent());
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("aanya@example.com");
    const cookie = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("creatorapp_session="));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Domain=/i);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it("register duplicate returns 409 EMAIL_TAKEN", async () => {
    await register(newAgent());
    const res = await register(newAgent());
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("login succeeds with the right password", async () => {
    await register(newAgent());
    const agent = newAgent();
    const res = await agent.post("/api/auth/login").send({ email: "aanya@example.com", password: "Creator@123" });
    expect(res.status).toBe(200);
    expect((await agent.get("/api/me")).status).toBe(200);
  });

  it("login with a wrong password returns 401 INCORRECT_PASSWORD", async () => {
    await register(newAgent());
    const res = await newAgent().post("/api/auth/login").send({ email: "aanya@example.com", password: "Wrong@1234" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INCORRECT_PASSWORD");
  });

  it("logout returns 204, then /api/me returns 401", async () => {
    const agent = newAgent();
    await register(agent);
    expect((await agent.get("/api/me")).status).toBe(200);
    const out = await agent.post("/api/auth/logout");
    expect(out.status).toBe(204);
    const me = await agent.get("/api/me");
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("an expired session returns 401 and clears the cookie", async () => {
    const agent = newAgent();
    await register(agent);
    await query("UPDATE sessions SET expires_at = now() - interval '1 minute'");
    const me = await agent.get("/api/me");
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe("UNAUTHENTICATED");
    expect(me.headers["set-cookie"]![0]).toMatch(/^creatorapp_session=;.*Expires=Thu, 01 Jan 1970/);
  });

  it("logout clears the cookie of an expired session", async () => {
    const agent = newAgent();
    await register(agent);
    await query("UPDATE sessions SET expires_at = now() - interval '1 minute'");
    const out = await agent.post("/api/auth/logout");
    expect(out.status).toBe(204);
    expect(out.headers["set-cookie"]![0]).toMatch(/^creatorapp_session=;.*Expires=Thu, 01 Jan 1970/);
  });

  // Off for now, like passwordResetRouter in modules/auth/index.ts.
  it.skip("forgot password returns 200 for known and unknown emails", async () => {
    await register(newAgent());
    expect((await newAgent().post("/api/auth/password/forgot").send({ email: "aanya@example.com" })).status).toBe(200);
    expect((await newAgent().post("/api/auth/password/forgot").send({ email: "ghost@example.com" })).status).toBe(200);
  });

  it("the 11th lookup in a minute returns 429 RATE_LIMITED", async () => {
    const agent = newAgent();
    for (let i = 0; i < 10; i++) {
      expect((await agent.post("/api/auth/lookup").send({ email: "a@example.com" })).status).toBe(200);
    }
    const res = await agent.post("/api/auth/lookup").send({ email: "a@example.com" });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
  });
});
