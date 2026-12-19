import type { BookingStats } from "@purplemerit/shared";
import { istMonthLabel, istWallClock } from "../../lib/istTime.js";
import type { DemoBookings, NewBooking } from "./bookings.repository.js";

/**
 * Demo bookings: Figma's people, prices and messages, with real dates relative to `now` (there is no
 * fan-side booking page in Figma). Kabir's call starts about 15 minutes after the first visit, so the
 * join window (10 min before), the live call and the call alerts can be seen without waiting.
 */
export const KABIR_STARTS_AFTER_MIN = 15;

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** The next 5-minute mark at least `minutes` after `now`, seconds zeroed ("4:00 PM", not "3:57:12 PM"). */
function nextFiveMinuteMark(now: Date, minutes: number): Date {
  const step = 5 * MINUTE_MS;
  return new Date(Math.ceil((now.getTime() + minutes * MINUTE_MS) / step) * step);
}

/** Fields an upcoming call doesn't show (history, quotes) stay empty. */
function upcoming(now: Date, call: Pick<NewBooking, "personName" | "personHandle" | "mode" | "durationMin" | "price" | "startsAt">): NewBooking {
  return {
    booker: "fan",
    personAvatarUrl: null,
    history: "",
    fanSince: "",
    requestedAt: now,
    message: "",
    fullMessage: "",
    otherRequestsForSlot: 0,
    ...call,
  };
}

export function buildDemoBookings(now: Date): DemoBookings {
  return {
    pending: [
      {
        booker: "fan",
        personName: "Priya Sharma",
        personHandle: "@priya.wellness",
        personAvatarUrl: null,
        history: "First-time booking",
        fanSince: `Fan since ${istMonthLabel(now, 2)}`,
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: istWallClock(now, 3, "16:00"),
        requestedAt: new Date(now.getTime() - 26 * HOUR_MS),
        message: "Excited to chat about my wellness routine — first time booking!",
        fullMessage:
          "Excited to chat about my wellness routine — first time booking! I’d love tips on building a morning habit.",
        otherRequestsForSlot: 1,
      },
      {
        booker: "fan",
        personName: "Rohan Mehta",
        personHandle: "@rohan.lifts",
        personAvatarUrl: null,
        history: "Booked 2 calls before",
        fanSince: `Fan since ${istMonthLabel(now, 7)}`,
        mode: "voice",
        durationMin: 15,
        price: 800,
        startsAt: istWallClock(now, 4, "11:00"),
        requestedAt: new Date(now.getTime() - 8 * HOUR_MS),
        message: "Quick fitness Q&A, following up on your last reel.",
        fullMessage: "Quick fitness Q&A, following up on your last reel.",
        otherRequestsForSlot: 0,
      },
    ],
    accepted: [
      upcoming(now, {
        personName: "Kabir Singh",
        personHandle: "@kabir.singh",
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: nextFiveMinuteMark(now, KABIR_STARTS_AFTER_MIN),
      }),
      upcoming(now, {
        personName: "Ananya Rao",
        personHandle: "@ananya.rao",
        mode: "voice",
        durationMin: 15,
        price: 800,
        startsAt: istWallClock(now, 2, "18:00"),
      }),
      upcoming(now, {
        personName: "Meera Iyer",
        personHandle: "@meera.iyer",
        mode: "video",
        durationMin: 30,
        price: 1500,
        startsAt: istWallClock(now, 5, "12:00"),
      }),
    ],
  };
}

/** Figma's stats cards with our demo numbers (decided in the UI phase: "whatever is in Figma, with our data"). */
export const DEMO_STATS: BookingStats = {
  totalAudioCalls: 1000,
  totalBookings: 1240,
  totalVideoCalls: 212,
  totalLiveStreams: 28,
  weeklyChange: { audio: 12, bookings: 18, video: 5, live: 2 },
  earnedThisMonth: 24300,
  earnedChangePct: 18,
};

/** "Your AI agent spoke with 2 brands — Zomato and Lenskart". */
export const DEMO_AI_BRANDS = ["Zomato", "Lenskart"];
