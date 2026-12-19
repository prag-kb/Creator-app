import { describe, expect, it } from "vitest";
import { createBookingsService } from "../../src/modules/bookings/bookings.service.js";
import { createClock, createFakeAvailability, createFakeBookings } from "../helpers/fakes.js";

const DECLINE = { reason: "not-available" as const, message: "", sendBookingLink: true };
const HOUR = 60 * 60 * 1000;

function setup() {
  const clock = createClock(new Date("2026-12-19T06:02:30.000Z"));
  const bookings = createFakeBookings();
  const availability = createFakeAvailability();
  const service = createBookingsService({ bookings, availability, now: clock.now, log: () => {} });
  return { clock, bookings, availability, service };
}

describe("bookings service", () => {
  it("first overview seeds 2 requests and 3 upcoming calls", async () => {
    const { service } = setup();
    const overview = await service.overview("u1");
    expect(overview.requests.map((r) => r.person.name)).toEqual(["Priya Sharma", "Rohan Mehta"]);
    expect(overview.upcoming.map((c) => c.person.name)).toEqual(["Kabir Singh", "Ananya Rao", "Meera Iyer"]);
    expect(overview.isSetUp).toBe(false);
    expect(overview.requests[0]!.otherRequestsForSlot).toBe(1);
  });

  it("Kabir starts on a 5-minute mark at least 15 minutes after now", async () => {
    const { service } = setup();
    const kabir = (await service.overview("u1")).upcoming[0]!;
    expect(kabir.startsAt).toBe("2026-12-19T06:20:00.000Z");
  });

  it("accept moves a request to upcoming", async () => {
    const { service } = setup();
    const priya = (await service.overview("u1")).requests[0]!;
    const after = await service.accept("u1", priya.id);
    expect(after.requests.map((r) => r.id)).not.toContain(priya.id);
    expect(after.upcoming.map((c) => c.id)).toContain(priya.id);
  });

  it("decline then undo restores the request", async () => {
    const { service } = setup();
    const rohan = (await service.overview("u1")).requests[1]!;
    expect((await service.decline("u1", rohan.id, DECLINE)).requests.map((r) => r.id)).not.toContain(rohan.id);
    expect((await service.undoDecline("u1", rohan.id)).requests.map((r) => r.id)).toContain(rohan.id);
  });

  it("undo brings a request back as it was, even if its deadline passed meanwhile", async () => {
    const { clock, bookings, service } = setup();
    const rohan = (await service.overview("u1")).requests[1]!;
    await service.decline("u1", rohan.id, DECLINE);
    clock.advance(40 * HOUR + 1); // past Rohan's 48h response deadline
    bookings.seededAt.set("u1", clock.now()); // keep the demo from its 2-hour refresh
    const restored = (await service.undoDecline("u1", rohan.id)).requests.find((r) => r.id === rohan.id);
    expect(restored).toEqual(rohan);
    expect((await service.accept("u1", rohan.id)).upcoming.map((c) => c.id)).toContain(rohan.id);
  });

  it("invalid moves are conflicts", async () => {
    const { service } = setup();
    const priya = (await service.overview("u1")).requests[0]!;
    await expect(service.undoDecline("u1", priya.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
    await service.decline("u1", priya.id, DECLINE);
    await expect(service.accept("u1", priya.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
  });

  it("an unknown or another creator's booking is not found", async () => {
    const { service } = setup();
    const priya = (await service.overview("u1")).requests[0]!;
    await expect(service.accept("u1", "00000000-0000-7000-8000-000000000000")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.accept("u2", priya.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("accepting an expired request is a conflict", async () => {
    const { clock, service } = setup();
    const rohan = (await service.overview("u1")).requests[1]!;
    // Rohan was requested 8h ago: 48h after that comes before 2h before his call.
    clock.advance(40 * HOUR + 1);
    await expect(service.accept("u1", rohan.id)).rejects.toMatchObject({ code: "BOOKING_STATUS_CONFLICT" });
  });

  it("expired requests and ended calls drop out of the overview", async () => {
    const { clock, service } = setup();
    await service.overview("u1");
    clock.advance(60 * 60 * 1000); // Kabir's 30-minute call (starts in ~18 min) has ended; seed is 1h old
    const overview = await service.overview("u1");
    expect(overview.upcoming.map((c) => c.person.name)).not.toContain("Kabir Singh");
  });

  it("demo data is refreshed after 2 hours", async () => {
    const { clock, service } = setup();
    const first = await service.overview("u1");
    await service.cancelUpcoming("u1");
    clock.advance(2 * HOUR - 1000);
    expect((await service.overview("u1")).upcoming).toEqual([]);
    clock.advance(2000);
    const refreshed = await service.overview("u1");
    expect(refreshed.upcoming).toHaveLength(3);
    expect(refreshed.upcoming[0]!.id).not.toBe(first.upcoming[0]!.id);
  });

  it("cancelUpcoming empties upcoming", async () => {
    const { service } = setup();
    await service.overview("u1");
    expect((await service.cancelUpcoming("u1")).upcoming).toEqual([]);
  });

  it("isSetUp follows the saved availability", async () => {
    const { availability, service } = setup();
    expect((await service.overview("u1")).isSetUp).toBe(false);
    await availability.upsert("u1", {
      timeZone: "Asia/Kolkata",
      weekly: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      unavailable: [],
      rules: { breakMin: 15, noticeHours: 24, bookAheadDays: 30 },
    });
    expect((await service.overview("u1")).isSetUp).toBe(true);
  });
});
