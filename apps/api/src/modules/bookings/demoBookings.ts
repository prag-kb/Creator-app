import type { BookingStats } from "@purplemerit/shared";
import { istMonthLabel, istWallClock } from "../../lib/istTime.js";
import type { NewBooking } from "./bookings.repository.js";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// Kabir's call starts about 15 minutes from now, so you can see a call that is about to start.
function kabirStartsAt(now: Date) {
  const fiveMinutes = 5 * MINUTE_MS;
  const inFifteenMinutes = now.getTime() + 15 * MINUTE_MS;
  return new Date(Math.ceil(inFifteenMinutes / fiveMinutes) * fiveMinutes);
}

export function buildDemoBookings(now: Date): NewBooking[] {
  // Accepted calls don't show these details.
  const noDetails = {
    personAvatarUrl: null,
    history: "",
    fanSince: "",
    requestedAt: now,
    message: "",
    fullMessage: "",
    otherRequestsForSlot: 0,
  };

  return [
    {
      status: "pending",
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
      status: "pending",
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
    {
      ...noDetails,
      status: "accepted",
      booker: "fan",
      personName: "Kabir Singh",
      personHandle: "@kabir.singh",
      mode: "video",
      durationMin: 30,
      price: 1500,
      startsAt: kabirStartsAt(now),
    },
    {
      ...noDetails,
      status: "accepted",
      booker: "fan",
      personName: "Ananya Rao",
      personHandle: "@ananya.rao",
      mode: "voice",
      durationMin: 15,
      price: 800,
      startsAt: istWallClock(now, 2, "18:00"),
    },
    {
      ...noDetails,
      status: "accepted",
      booker: "fan",
      personName: "Meera Iyer",
      personHandle: "@meera.iyer",
      mode: "video",
      durationMin: 30,
      price: 1500,
      startsAt: istWallClock(now, 5, "12:00"),
    },
  ];
}

export const DEMO_STATS: BookingStats = {
  totalAudioCalls: 1000,
  totalBookings: 1240,
  totalVideoCalls: 212,
  totalLiveStreams: 28,
  weeklyChange: { audio: 12, bookings: 18, video: 5, live: 2 },
  earnedThisMonth: 24300,
  earnedChangePct: 18,
};

export const DEMO_AI_BRANDS = ["Zomato", "Lenskart"];
