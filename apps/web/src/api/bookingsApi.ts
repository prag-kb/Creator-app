/**
 * Bookings + Availability API calls, used through `useFetch`. Every bookings action returns the
 * whole overview, so the page re-renders from one response.
 */

import type { Availability, BookingsOverview, DeclineInput } from "@purplemerit/shared";
import { apiRequest } from "@/lib/apiRequest";

/** GET /api/bookings — C0 (not set up) or C1: requests, upcoming calls and header numbers. */
export function getBookingsOverview(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>("/api/bookings");
}

/** POST /api/bookings/:id/accept — the request becomes an upcoming call. */
export function acceptRequest(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/accept`, { method: "POST" });
}

/** POST /api/bookings/:id/decline — refunds the fan (C36 → C32). */
export function declineRequest(id: string, input: DeclineInput): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/decline`, {
    method: "POST",
    json: input,
  });
}

/** POST /api/bookings/:id/undo-decline — C32 "Undo". */
export function undoDecline(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/undo-decline`, { method: "POST" });
}

/** POST /api/bookings/cancel-upcoming — C49 "Cancel all upcoming calls". */
export function cancelAllUpcoming(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>("/api/bookings/cancel-upcoming", { method: "POST" });
}

/** GET /api/availability — C5 (Figma's defaults until the first save). */
export function getAvailability(): Promise<Availability> {
  return apiRequest<Availability>("/api/availability");
}

/** PUT /api/availability — "Save availability" (C40 → C40b). The first save finishes bookings setup (C0 → C1). */
export function saveAvailability(availability: Availability): Promise<Availability> {
  return apiRequest<Availability>("/api/availability", { method: "PUT", json: availability });
}
