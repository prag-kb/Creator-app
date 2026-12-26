import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAvailability } from "../../src/modules/availability/availability.repository.js";
import {
  acceptRequest,
  cancelUpcoming,
  declineRequest,
  getOverview,
  resetDemo,
  undoDecline,
} from "../../src/modules/bookings/bookings.service.js";
import { freezeClock, moveClock } from "../helpers/clock.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

const DECLINE = { reason: "not-available" as const, message: "", sendBookingLink: true };
const HOUR = 60 * 60 * 1000;
let userId: string;

beforeEach(async () => {
  await resetDb();
  userId = await createUser();
  freezeClock("2026-12-19T06:02:30.000Z");
});
afterEach(() => {
  vi.useRealTimers();
});
afterAll(closeDb);

describe("bookings service", () => {
  it("first overview seeds 2 requests and 3 upcoming calls", async () => {
    const overview = await getOverview(userId);
    expect(overview.requests.map((r) => r.person.name)).toEqual(["Priya Sharma", "Rohan Mehta"]);
    expect(overview.upcoming.map((c) => c.person.name)).toEqual(["Kabir Singh", "Ananya Rao", "Meera Iyer"]);
    expect(overview.isSetUp).toBe(false);
    expect(overview.requests[0]!.otherRequestsForSlot).toBe(1);
    const all = [...overview.requests, ...overview.upcoming];
    expect(all.every((b) => b.priority === "normal" && !b.newTimeToConfirm)).toBe(true);
  });

  it("Kabir starts on a 5-minute mark at least 15 minutes after now", async () => {
    const kabir = (await getOverview(userId)).upcoming[0]!;
    expect(kabir.startsAt).toBe("2026-12-19T06:20:00.000Z");
  });

  it("accept moves a request to upcoming", async () => {
    const priya = (await getOverview(userId)).requests[0]!;
    await acceptRequest(userId, priya.id);
    const after = await getOverview(userId);
    expect(after.requests.map((r) => r.id)).not.toContain(priya.id);
    expect(after.upcoming.map((c) => c.id)).toContain(priya.id);
  });

  it("decline then undo restores the request", async () => {
    const rohan = (await getOverview(userId)).requests[1]!;
    await declineRequest(userId, rohan.id, DECLINE);
    expect((await getOverview(userId)).requests.map((r) => r.id)).not.toContain(rohan.id);
    await undoDecline(userId, rohan.id);
    expect((await getOverview(userId)).requests.map((r) => r.id)).toContain(rohan.id);
  });

  it("undo brings a request back as it was, even if its deadline passed meanwhile", async () => {
    const rohan = (await getOverview(userId)).requests[1]!;
    await declineRequest(userId, rohan.id, DECLINE);
    moveClock(40 * HOUR + 1);
    await undoDecline(userId, rohan.id);
    const restored = (await getOverview(userId)).requests.find((r) => r.id === rohan.id);
    expect(restored).toEqual(rohan);
    await acceptRequest(userId, rohan.id);
    expect((await getOverview(userId)).upcoming.map((c) => c.id)).toContain(rohan.id);
  });

  it("invalid moves are conflicts", async () => {
    const priya = (await getOverview(userId)).requests[0]!;
    await expect(undoDecline(userId, priya.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
    await declineRequest(userId, priya.id, DECLINE);
    await expect(acceptRequest(userId, priya.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
  });

  it("an unknown or another creator's booking is not found", async () => {
    const priya = (await getOverview(userId)).requests[0]!;
    await expect(acceptRequest(userId, "00000000-0000-7000-8000-000000000000")).rejects.toMatchObject({ code: "NOT_FOUND" });
    const otherUserId = await createUser("other@example.com");
    await expect(acceptRequest(otherUserId, priya.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("accepting an expired request is a conflict", async () => {
    const rohan = (await getOverview(userId)).requests[1]!;
    moveClock(40 * HOUR + 1);
    await expect(acceptRequest(userId, rohan.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
  });

  it("expired requests and ended calls drop out of the overview", async () => {
    await getOverview(userId);
    moveClock(60 * 60 * 1000);
    const overview = await getOverview(userId);
    expect(overview.upcoming.map((c) => c.person.name)).not.toContain("Kabir Singh");
  });

  it("changes are still there the next day", async () => {
    const priya = (await getOverview(userId)).requests[0]!;
    await acceptRequest(userId, priya.id);
    moveClock(24 * HOUR);
    const nextDay = await getOverview(userId);
    expect(nextDay.upcoming.map((c) => c.id)).toContain(priya.id);
    expect(nextDay.upcoming.map((c) => c.person.name)).not.toContain("Kabir Singh");
  });

  it("resetDemo brings the demo bookings back, for this creator only", async () => {
    const otherUserId = await createUser("other@example.com");
    const others = await getOverview(otherUserId);
    await getOverview(userId);
    await cancelUpcoming(userId);
    await resetDemo(userId);
    const reset = await getOverview(userId);
    expect(reset.requests).toHaveLength(2);
    expect(reset.upcoming).toHaveLength(3);
    expect(await getOverview(otherUserId)).toEqual(others);
  });

  it("cancelUpcoming empties upcoming", async () => {
    await getOverview(userId);
    await cancelUpcoming(userId);
    expect((await getOverview(userId)).upcoming).toEqual([]);
  });

  it("isSetUp follows the saved availability", async () => {
    expect((await getOverview(userId)).isSetUp).toBe(false);
    await saveAvailability(userId, {
      timeZone: "Asia/Kolkata",
      weekly: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      unavailable: [],
      rules: { breakMin: 15, noticeHours: 24, bookAheadDays: 30 },
    });
    expect((await getOverview(userId)).isSetUp).toBe(true);
  });
});
