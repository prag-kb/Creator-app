import type { AgentConfirmation, AgentMessage, AgentReply, UndoResult } from "@creatorapp/shared";
import { apiRequest } from "@/lib/apiRequest";
import { cancelCall, declineRequest } from "./bookingsApi";
import { deleteEvent } from "./eventsApi";
import { agent } from "./Url";

export function askAgent(input: AgentMessage) {
  return apiRequest<AgentReply>(agent.requests, { method: "POST", json: input });
}

export function undoAgentRequest(requestId: string) {
  return apiRequest<UndoResult>(agent.undo(requestId), { method: "POST" });
}

// The creator pressed Yes. The agent itself can't do any of these.
export async function confirmAction({ action, id }: AgentConfirmation) {
  if (action === "delete_event") await deleteEvent(id);
  if (action === "cancel_call") await cancelCall(id);
  if (action === "decline_request") await declineRequest(id, { reason: "other", message: "", sendBookingLink: false });
}
