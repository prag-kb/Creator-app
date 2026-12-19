import moment, { type Moment } from "moment";
import type { Availability, BookingsOverview, UnavailableDays } from "@/types/bookings";

/**
 * Demo Bookings data: Figma's people, prices, messages and dates. The demo runs on Figma's calendar
 * (today = Mon, Oct 5 2026, see demoNow) with the real time of day, and times are relative to the
 * moment the demo starts (decided: "relative to now"), so the join window, live call and call alerts
 * can be seen without waiting. Kabir's call starts 15 minutes after the demo starts:
 * "Starts in 15 min" → join window + alert at 10 min before → live + "call started" alert.
 */
export const KABIR_STARTS_AFTER_MIN = 15;

/** Figma's "today": C1 shows Kabir "TODAY 5", Ananya "WED 7", Priya "Thu, Oct 8", Meera "SAT 10"; C27 opens on October 2026. */
export const DEMO_TODAY = "2026-10-05";

/** The demo clock: Figma's date (DEMO_TODAY) at the real time of day. Use it wherever the app needs "now". */
export function demoNow(): Moment {
  const real = moment();
  const days = moment(DEMO_TODAY).diff(real.clone().startOf("day"), "days");
  return real.add(days, "days");
}

/** `day` days from `anchor` at `time` ("HH:mm"). */
function at(anchor: Moment, day: number, time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return anchor.clone().add(day, "days").hour(hour).minute(minute).second(0).millisecond(0).toISOString();
}

/** Next 5-minute mark at least `minutes` after `anchor`, so Kabir's call starts on a clean time. */
function roundedAfter(anchor: Moment, minutes: number): string {
  const target = anchor.clone().add(minutes, "minutes").second(0).millisecond(0);
  const remainder = target.minute() % 5;
  if (remainder) target.add(5 - remainder, "minutes");
  return target.toISOString();
}

export function buildDemoOverview(anchor: Moment): BookingsOverview {
  return {
    isSetUp: false,
    requests: [
      {
        id: "req-priya",
        booker: "fan",
        person: { name: "Priya Sharma", handle: "@priya.wellness", avatarUrl: null },
        history: "First-time booking",
        fanSince: "Fan since Aug 2026",
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: at(anchor, 3, "16:00"),
        requestedAt: anchor.clone().subtract(26, "hours").toISOString(),
        message: "Excited to chat about my wellness routine — first time booking!",
        fullMessage:
          "Excited to chat about my wellness routine — first time booking! I’d love tips on building a morning habit.",
        otherRequestsForSlot: 1,
      },
      {
        id: "req-rohan",
        booker: "fan",
        person: { name: "Rohan Mehta", handle: "@rohan.lifts", avatarUrl: null },
        history: "Booked 2 calls before",
        fanSince: "Fan since Mar 2026",
        mode: "voice",
        durationMin: 15,
        price: 800,
        startsAt: at(anchor, 4, "11:00"),
        requestedAt: anchor.clone().subtract(8, "hours").toISOString(),
        message: "Quick fitness Q&A, following up on your last reel.",
        fullMessage: "Quick fitness Q&A, following up on your last reel.",
        otherRequestsForSlot: 0,
      },
    ],
    upcoming: [
      {
        id: "call-kabir",
        booker: "fan",
        person: { name: "Kabir Singh", handle: "@kabir.singh", avatarUrl: null },
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: roundedAfter(anchor, KABIR_STARTS_AFTER_MIN),
      },
      {
        id: "call-ananya",
        booker: "fan",
        person: { name: "Ananya Rao", handle: "@ananya.rao", avatarUrl: null },
        mode: "voice",
        durationMin: 15,
        price: 800,
        startsAt: at(anchor, 2, "18:00"),
      },
      {
        id: "call-meera",
        booker: "fan",
        person: { name: "Meera Iyer", handle: "@meera.iyer", avatarUrl: null },
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: at(anchor, 5, "12:00"),
      },
    ],
    stats: {
      // Our demo numbers in Figma's cards (decided: "whatever is in Figma, with our data").
      totalAudioCalls: 1000,
      totalBookings: 1240,
      totalVideoCalls: 212,
      totalLiveStreams: 28,
      weeklyChange: { audio: 12, bookings: 18, video: 5, live: 2 },
      earnedThisMonth: 24300,
      earnedChangePct: 18,
    },
    aiAgentBrands: ["Zomato", "Lenskart"],
  };
}

/** Figma's "Travelling" block: Oct 15–18. */
function demoUnavailable(anchor: Moment): UnavailableDays[] {
  const from = anchor.clone().add(10, "days");
  return [
    {
      id: "off-travelling",
      from: from.format("YYYY-MM-DD"),
      to: from.clone().add(3, "days").format("YYYY-MM-DD"),
      note: "Travelling",
    },
  ];
}

/** Figma C5's weekly hours and booking rules. */
export function buildDemoAvailability(anchor: Moment): Availability {
  return {
    timeZone: "Asia/Kolkata",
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
    unavailable: demoUnavailable(anchor),
    rules: { ...RECOMMENDED_RULES },
  };
}

/** "Reset to recommended" (C5): 15 min break, 30 days ahead, 24 hours' notice. */
export const RECOMMENDED_RULES = { breakMin: 15, bookAheadDays: 30, noticeHours: 24 } as const;

/** Booking link domain (Figma: "creator.link/aisha"); the username comes from the signed-in profile. */
export const BOOKING_LINK_DOMAIN = "creator.link";

/** Initial for the round avatar placeholder ("P"). */
export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

