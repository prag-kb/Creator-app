import { describe, expect, it } from "vitest";
import { istDateString, istMonthLabel, istWallClock } from "../../src/lib/istTime.js";

describe("IST time helpers", () => {
  it("seed uses the IST calendar day at 19:00 UTC", () => {
    expect(istDateString(new Date("2026-12-19T19:00:00Z"))).toBe("2026-12-20");
    expect(istDateString(new Date("2026-12-19T18:00:00Z"))).toBe("2026-12-19");
  });

  it("wall-clock times are IST, not server time", () => {
    expect(istWallClock(new Date("2026-12-19T10:00:00Z"), 3, "16:00").toISOString()).toBe("2026-12-22T10:30:00.000Z");
  });

  it("month labels count back in IST months", () => {
    expect(istMonthLabel(new Date("2026-10-05T06:00:00Z"), 2)).toBe("Aug 2026");
    expect(istMonthLabel(new Date("2026-01-15T06:00:00Z"), 2)).toBe("Nov 2025");
  });
});
