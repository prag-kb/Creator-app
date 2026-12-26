import type { EventInput, EventsOverview } from "@creatorapp/shared";
import { apiRequest } from "@/lib/apiRequest";
import { events } from "./Url";

export function getEvents() {
  return apiRequest<EventsOverview>(events.all);
}

export function addEvent(event: EventInput) {
  return apiRequest<EventsOverview>(events.all, { method: "POST", json: event });
}

export function updateEvent(id: string, event: EventInput) {
  return apiRequest<EventsOverview>(events.one(id), { method: "PUT", json: event });
}

export function deleteEvent(id: string) {
  return apiRequest<EventsOverview>(events.one(id), { method: "DELETE" });
}
