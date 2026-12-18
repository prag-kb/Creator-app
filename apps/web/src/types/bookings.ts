/**
 * Bookings (1:1 calls) and Availability. Dates are ISO strings so the same shapes can come
 * from the API later; the demo seed is built relative to "now" (see constants/bookingsDemo.ts).
 */

export type CallMode = "video" | "voice";

/** Who booked: Figma designs only the Fans side; Brands is shown but inactive. */
export type Booker = "fan" | "brand";

export type CallPerson = {
  name: string;
  /** "@priya.wellness" */
  handle: string;
  /** Avatar image; null shows the initial (Figma's "P" circle). */
  avatarUrl: string | null;
};

/** A request in "Needs your response" (C1 / C23 / C36). */
export type CallRequest = {
  id: string;
  booker: Booker;
  person: CallPerson;
  /** "First-time booking" / "Booked 2 calls before". */
  history: string;
  /** "Fan since Aug 2026" (C23 panel). */
  fanSince: string;
  mode: CallMode;
  durationMin: number;
  /** Rupees, paid up front and held until accepted. */
  price: number;
  startsAt: string;
  requestedAt: string;
  /** Short quote on the card; the panel shows `fullMessage`. */
  message: string;
  fullMessage: string;
  /** Other pending requests for the same slot ("1 other request for this time"). */
  otherRequestsForSlot: number;
};

/** A booked call in "Upcoming" (C1, C48, C50, C49). */
export type UpcomingCall = {
  id: string;
  booker: Booker;
  person: CallPerson;
  mode: CallMode;
  durationMin: number;
  price: number;
  startsAt: string;
};

export type DeclineReason = "not-available" | "not-offered" | "fully-booked" | "other";

export type DeclineInput = {
  reason: DeclineReason;
  /** Optional, up to 300 characters (C36). */
  message: string;
  sendBookingLink: boolean;
};

/** Header numbers (C1 stats cards and the C23 / C32 summary cards), in our demo data. */
export type BookingStats = {
  totalAudioCalls: number;
  totalBookings: number;
  totalVideoCalls: number;
  totalLiveStreams: number;
  /** "+12 from last week" for each card, same order. */
  weeklyChange: { audio: number; bookings: number; video: number; live: number };
  earnedThisMonth: number;
  /** "+18% vs September". */
  earnedChangePct: number;
};

export type BookingsOverview = {
  /** False until the creator saves availability the first time: /bookings shows C0 instead of C1. */
  isSetUp: boolean;
  requests: CallRequest[];
  upcoming: UpcomingCall[];
  stats: BookingStats;
  /** "Your AI agent spoke with 2 brands — Zomato and Lenskart". */
  aiAgentBrands: string[];
};

/** "HH:mm", 24-hour, in the creator's time zone. */
export type TimeOfDay = string;

export type TimeRange = { start: TimeOfDay; end: TimeOfDay };

/** 0 = Sunday … 6 = Saturday. An empty list means "Unavailable". */
export type WeeklyHours = Record<0 | 1 | 2 | 3 | 4 | 5 | 6, TimeRange[]>;

export type Weekday = keyof WeeklyHours;

export type UnavailableDays = {
  id: string;
  /** "YYYY-MM-DD", inclusive. */
  from: string;
  to: string;
  /** "Travelling" / "Goa shoot" (optional note for yourself). */
  note: string;
};

export type BookingRules = {
  breakMin: number;
  bookAheadDays: number;
  noticeHours: number;
};

export type Availability = {
  timeZone: string;
  weekly: WeeklyHours;
  unavailable: UnavailableDays[];
  rules: BookingRules;
};
