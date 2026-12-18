/**
 * Bookings + Availability API calls, used through `useFetch`.
 *
 * PLUG: mocked until the Bookings API exists. State lives in sessionStorage (one demo per tab,
 * kept across reloads and between /bookings and /bookings/availability), with a short delay so
 * loading states ("Saving…") show. When the API lands only these function bodies change: each
 * becomes an `apiRequest` call with the same input and output shapes.
 */

import { buildDemoAvailability, buildDemoOverview, demoNow } from "@/constants/bookingsDemo";
import type { Availability, BookingsOverview, CallRequest, DeclineInput, UpcomingCall } from "@/types/bookings";

const STORAGE_KEY = "pm.bookings.demo.v2";
const LATENCY_MS = 600;

type DemoState = {
  overview: BookingsOverview;
  availability: Availability;
  /** Requests declined in this session, kept so "Undo" (C32) can restore them. */
  declined: CallRequest[];
};

function wait(ms = LATENCY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readState(): DemoState {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved) as DemoState;
  const anchor = demoNow();
  const fresh: DemoState = {
    overview: buildDemoOverview(anchor),
    availability: buildDemoAvailability(anchor),
    declined: [],
  };
  writeState(fresh);
  return fresh;
}

function writeState(state: DemoState): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function update(change: (state: DemoState) => void): DemoState {
  const state = readState();
  change(state);
  writeState(state);
  return state;
}

/** GET /api/bookings — C0 (not set up) or C1: requests, upcoming calls and header numbers. */
export async function getBookingsOverview(): Promise<BookingsOverview> {
  await wait(200);
  return readState().overview;
}

/** POST /api/bookings/requests/:id/accept — the request becomes an upcoming call. */
export async function acceptRequest(id: string): Promise<BookingsOverview> {
  await wait();
  return update(({ overview }) => {
    const request = overview.requests.find((item) => item.id === id);
    if (!request) throw new Error("NOT_FOUND");
    overview.requests = overview.requests.filter((item) => item.id !== id);
    const call: UpcomingCall = {
      id: `call-${request.id}`,
      booker: request.booker,
      person: request.person,
      mode: request.mode,
      durationMin: request.durationMin,
      price: request.price,
      startsAt: request.startsAt,
    };
    overview.upcoming = [...overview.upcoming, call].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }).overview;
}

/** POST /api/bookings/requests/:id/decline — refunds the fan (C36 → C32). */
export async function declineRequest(id: string, input: DeclineInput): Promise<BookingsOverview> {
  void input; // Sent to the API later (reason, message, booking link).
  await wait();
  return update((state) => {
    const request = state.overview.requests.find((item) => item.id === id);
    if (!request) throw new Error("NOT_FOUND");
    state.overview.requests = state.overview.requests.filter((item) => item.id !== id);
    state.declined = [...state.declined.filter((item) => item.id !== id), request];
  }).overview;
}

/** POST /api/bookings/requests/:id/undo-decline — C32 "Undo". */
export async function undoDecline(id: string): Promise<BookingsOverview> {
  await wait(300);
  return update((state) => {
    const request = state.declined.find((item) => item.id === id);
    if (!request) throw new Error("NOT_FOUND");
    state.declined = state.declined.filter((item) => item.id !== id);
    state.overview.requests = [...state.overview.requests, request].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }).overview;
}

/** POST /api/bookings/upcoming/cancel-all — C49 "Cancel all upcoming calls". */
export async function cancelAllUpcoming(): Promise<BookingsOverview> {
  await wait();
  return update(({ overview }) => {
    overview.upcoming = [];
  }).overview;
}

/** GET /api/availability — C5. */
export async function getAvailability(): Promise<Availability> {
  await wait(200);
  return readState().availability;
}

/** PUT /api/availability — "Save availability" (C40 → C40b). The first save finishes bookings setup (C0 → C1). */
export async function saveAvailability(availability: Availability): Promise<Availability> {
  await wait(900);
  return update((state) => {
    state.availability = availability;
    state.overview.isSetUp = true;
  }).availability;
}
