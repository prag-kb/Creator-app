import { RECOMMENDED_RULES, TIME_ZONE, type Availability } from "@purplemerit/shared";
import { istDateString } from "../../lib/istTime.js";

/**
 * What C5 shows before the creator saves anything: Figma's weekly hours, Figma's "Travelling" block
 * (10–13 days from today, as Oct 15–18 is from Figma's Oct 5) and the recommended booking rules.
 */
export function buildDefaultAvailability(now: Date): Availability {
  return {
    timeZone: TIME_ZONE,
    weekly: {
      0: [],
      1: [
        { start: "10:00", end: "13:00" },
        { start: "15:00", end: "18:00" },
      ],
      2: [
        { start: "10:00", end: "13:00" },
        { start: "14:00", end: "18:00" },
      ],
      3: [{ start: "10:00", end: "18:00" }],
      4: [
        { start: "11:00", end: "13:00" },
        { start: "14:00", end: "18:00" },
      ],
      5: [{ start: "10:00", end: "16:00" }],
      6: [{ start: "11:00", end: "14:00" }],
    },
    unavailable: [{ id: "off-travelling", from: istDateString(now, 10), to: istDateString(now, 13), note: "Travelling" }],
    rules: { ...RECOMMENDED_RULES },
  };
}
