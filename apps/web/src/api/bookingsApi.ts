
import type { Availability, BookingsOverview, DeclineInput } from "@creatorapp/shared";
import { apiRequest } from "@/lib/apiRequest";

export function getBookingsOverview(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>("/api/bookings");
}

export function acceptRequest(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/accept`, { method: "POST" });
}

export function declineRequest(id: string, input: DeclineInput): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/decline`, {
    method: "POST",
    json: input,
  });
}

export function undoDecline(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(`/api/bookings/${encodeURIComponent(id)}/undo-decline`, { method: "POST" });
}

export function cancelAllUpcoming(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>("/api/bookings/cancel-upcoming", { method: "POST" });
}

export function resetDemo(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>("/api/bookings/reset-demo", { method: "POST" });
}

export function getAvailability(): Promise<Availability> {
  return apiRequest<Availability>("/api/availability");
}

export function saveAvailability(availability: Availability): Promise<Availability> {
  return apiRequest<Availability>("/api/availability", { method: "PUT", json: availability });
}
