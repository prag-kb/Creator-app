import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "../../src/db/pool.js";
import { closeDb, resetDb } from "../helpers/db.js";
import { newAgent, register, resetLimiters } from "../helpers/app.js";

const DECLINE = { reason: "not-available", message: "Travelling that day", sendBookingLink: true };

beforeEach(async () => {
  await resetDb();
  resetLimiters();
});
afterAll(closeDb);

async function signedIn(email = "creator@example.com") {
  const agent = newAgent();
  await register(agent, email);
  return agent;
}

describe("bookings routes", () => {
  it("needs a session", async () => {
    expect((await newAgent().get("/api/bookings")).status).toBe(401);
    expect((await newAgent().post("/api/bookings/cancel-upcoming")).status).toBe(401);
    expect((await newAgent().post("/api/bookings/reset-demo")).status).toBe(401);
  });

  it("first load seeds Figma's demo bookings, not set up yet", async () => {
    const agent = await signedIn();
    const res = await agent.get("/api/bookings");
    expect(res.status).toBe(200);
    expect(res.body.isSetUp).toBe(false);
    expect(res.body.requests.map((r: { person: { name: string } }) => r.person.name)).toEqual(["Priya Sharma", "Rohan Mehta"]);
    expect(res.body.upcoming).toHaveLength(3);
    expect(res.body.stats.earnedThisMonth).toBe(24300);
  });

  it("parallel first loads seed once", async () => {
    const agent = await signedIn();
    await Promise.all([agent.get("/api/bookings"), agent.get("/api/bookings")]);
    const [row] = await query<{ count: number }>("SELECT count(*)::int AS count FROM bookings");
    expect(row!.count).toBe(5);
  });

  it("accept, decline, undo and cancel-upcoming", async () => {
    const agent = await signedIn();
    const { requests } = (await agent.get("/api/bookings")).body;
    const [priya, rohan] = requests;

    const accepted = await agent.post(`/api/bookings/${priya.id}/accept`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.upcoming.map((c: { id: string }) => c.id)).toContain(priya.id);

    const declined = await agent.post(`/api/bookings/${rohan.id}/decline`).send(DECLINE);
    expect(declined.status).toBe(200);
    expect(declined.body.requests).toEqual([]);
    const [stored] = await query<{ decline_reason: string; send_booking_link: boolean }>(
      "SELECT decline_reason, send_booking_link FROM bookings WHERE id = $1",
      [rohan.id],
    );
    expect(stored).toEqual({ decline_reason: "not-available", send_booking_link: true });

    const undone = await agent.post(`/api/bookings/${rohan.id}/undo-decline`);
    expect(undone.status).toBe(200);
    expect(undone.body.requests).toEqual([rohan]);

    const cancelled = await agent.post("/api/bookings/cancel-upcoming");
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.upcoming).toEqual([]);
  });

  it("cancels one call, only once and only for its own creator", async () => {
    const agent = await signedIn();
    const [first, ...others] = (await agent.get("/api/bookings")).body.upcoming;
    const cancel = `/api/bookings/${first.id}/cancel`;

    expect((await newAgent().post(cancel)).status).toBe(401);
    const other = newAgent();
    await register(other, "other@example.com");
    expect((await other.post(cancel)).status).toBe(404);

    const cancelled = await agent.post(cancel);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.upcoming).toEqual(others);
    expect((await agent.post(cancel)).status).toBe(409);
  });

  it("an invalid move is 409 BOOKING_STATUS_CONFLICT", async () => {
    const agent = await signedIn();
    const [priya] = (await agent.get("/api/bookings")).body.requests;
    const res = await agent.post(`/api/bookings/${priya.id}/undo-decline`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("BOOKING_STATUS_CONFLICT");
  });

  it("another creator's booking is 404", async () => {
    const owner = await signedIn("owner@example.com");
    const [priya] = (await owner.get("/api/bookings")).body.requests;
    const other = await signedIn("other@example.com");
    const res = await other.post(`/api/bookings/${priya.id}/accept`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    const [row] = await query<{ status: string }>("SELECT status FROM bookings WHERE id = $1", [priya.id]);
    expect(row!.status).toBe("pending");
  });

  it("a malformed id or decline body is 400", async () => {
    const agent = await signedIn();
    const [priya] = (await agent.get("/api/bookings")).body.requests;
    expect((await agent.post("/api/bookings/not-a-uuid/accept")).status).toBe(400);
    const res = await agent.post(`/api/bookings/${priya.id}/decline`).send({ ...DECLINE, message: "x".repeat(301) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("reset-demo adds fresh demo bookings, once even when clicked twice", async () => {
    const agent = await signedIn();
    const first = (await agent.get("/api/bookings")).body;
    await agent.post("/api/bookings/cancel-upcoming");
    const [reset] = await Promise.all([
      agent.post("/api/bookings/reset-demo"),
      agent.post("/api/bookings/reset-demo"),
    ]);
    expect(reset.status).toBe(200);
    expect(reset.body.upcoming).toHaveLength(3);
    expect(reset.body.upcoming[0].id).not.toBe(first.upcoming[0].id);
    const [row] = await query<{ count: number }>("SELECT count(*)::int AS count FROM bookings");
    expect(row!.count).toBe(5);
  });
});
