import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

// Off for now, like otpRouter in modules/auth/index.ts.
describe.skip("otp routes", () => {
  it("send returns the display target and the demo devCode", async () => {
    const res = await newAgent().post("/api/auth/otp/send").send({ phone: "9876543210" });
    expect(res.status).toBe(200);
    expect(res.body.target).toBe("+91 98765 43210");
    expect(res.body.devCode).toBe("482916");
  });

  it("verify with the right code sets the session cookie", async () => {
    const agent = newAgent();
    await agent.post("/api/auth/otp/send").send({ phone: "+91 98765 43210" });
    const res = await agent.post("/api/auth/otp/verify").send({ phone: "9876543210", code: "482916" });
    expect(res.status).toBe(200);
    expect(res.body.user.phone).toBe("+919876543210");
    const cookie = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("creatorapp_session="));
    expect(cookie).toMatch(/HttpOnly/i);
    expect((await agent.get("/api/me")).status).toBe(200);
  });

  it("verify with a wrong code returns 400 OTP_MISMATCH", async () => {
    const agent = newAgent();
    await agent.post("/api/auth/otp/send").send({ phone: "9876543210" });
    const res = await agent.post("/api/auth/otp/verify").send({ phone: "9876543210", code: "111111" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("OTP_MISMATCH");
  });

  it("a second send within 30s returns 429 OTP_COOLDOWN", async () => {
    const agent = newAgent();
    await agent.post("/api/auth/otp/send").send({ phone: "9876543210" });
    const res = await agent.post("/api/auth/otp/send").send({ phone: "9876543210" });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("OTP_COOLDOWN");
  });
});
