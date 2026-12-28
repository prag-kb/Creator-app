
import type { Availability, BookingsOverview, DeclineInput } from "@creatorapp/shared";
import { apiRequest } from "@/lib/apiRequest";
import { availability as availabilityUrl, bookings } from "./Url";

export function getBookingsOverview(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.overview);
}

export function acceptRequest(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.accept(id), { method: "POST" });
}

export function declineRequest(id: string, input: DeclineInput): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.decline(id), {
    method: "POST",
    json: input,
  });
}

export function undoDecline(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.undoDecline(id), { method: "POST" });
}

export function confirmTime(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.confirmTime(id), { method: "POST" });
}

export function cancelCall(id: string): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.cancel(id), { method: "POST" });
}

export function cancelAllUpcoming(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.cancelUpcoming, { method: "POST" });
}

export function resetDemo(): Promise<BookingsOverview> {
  return apiRequest<BookingsOverview>(bookings.resetDemo, { method: "POST" });
}

export function getAvailability(): Promise<Availability> {
  return apiRequest<Availability>(availabilityUrl.hours);
}

export function saveAvailability(availability: Availability): Promise<Availability> {
  return apiRequest<Availability>(availabilityUrl.hours, { method: "PUT", json: availability });
}
