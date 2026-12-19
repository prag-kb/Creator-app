import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { RECOMMENDED_RULES } from "@purplemerit/shared";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

describe("availability routes", () => {
  it("needs a session", async () => {
    expect((await newAgent().get("/api/availability")).status).toBe(401);
  });

  it("returns Figma's defaults before setup, and the first save sets bookings up", async () => {
    const agent = newAgent();
    await register(agent);
    const defaults = await agent.get("/api/availability");
    expect(defaults.status).toBe(200);
    expect(defaults.body.rules).toEqual(RECOMMENDED_RULES);
    expect((await agent.get("/api/bookings")).body.isSetUp).toBe(false);

    const edited = { ...defaults.body, rules: { breakMin: 30, noticeHours: 2, bookAheadDays: 90 } };
    edited.weekly["0"] = [{ start: "09:00", end: "10:00" }];
    const saved = await agent.put("/api/availability").send(edited);
    expect(saved.status).toBe(200);

    const again = await agent.get("/api/availability");
    expect(again.body).toEqual(edited);
    expect((await agent.get("/api/bookings")).body.isSetUp).toBe(true);
  });

  it("rejects a rule value that isn't a dropdown choice", async () => {
    const agent = newAgent();
    await register(agent);
    const defaults = (await agent.get("/api/availability")).body;
    const res = await agent.put("/api/availability").send({ ...defaults, rules: { ...defaults.rules, breakMin: 11 } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects overlapping hours", async () => {
    const agent = newAgent();
    await register(agent);
    const defaults = (await agent.get("/api/availability")).body;
    defaults.weekly["1"] = [
      { start: "10:00", end: "13:00" },
      { start: "12:00", end: "15:00" },
    ];
    expect((await agent.put("/api/availability").send(defaults)).status).toBe(400);
  });
});
