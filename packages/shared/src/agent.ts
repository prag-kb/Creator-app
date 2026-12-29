import { z } from "zod";
import type { Clash } from "./events";

export const AGENT_MESSAGE_MAX = 300;
export const AGENT_REQUESTS_PER_DAY = 20;

// The previous message and reply give an answer such as "at 3 PM" its meaning.
export const agentMessageSchema = z.object({
  message: z.string().trim().min(1).max(AGENT_MESSAGE_MAX),
  previous: z
    .object({ message: z.string().max(AGENT_MESSAGE_MAX), reply: z.string().max(2000) })
    .optional(),
});

export type AgentMessage = z.infer<typeof agentMessageSchema>;

type Times = { startsAt: string; endsAt: string };

/** One thing that is different after the request. It has no times when it is about the weekly hours or days off. */
export type AgentChange = {
  kind: "event" | "call" | "availability";
  title: string;
  /** Null when the agent added it. */
  before: Times | null;
  after: Times | null;
};

/** Something the agent only does after the creator presses Yes. */
export type AgentConfirmation = Times & {
  action: "delete_event" | "cancel_call" | "decline_request";
  id: string;
  title: string;
};

export type AgentReply = {
  /** Undo needs this id. */
  requestId: string;
  reply: string;
  /** Read from the database, so it is right even when the model's reply is not. */
  changes: AgentChange[];
  /** Clashes that wait for the creator, about the things in `changes`. */
  clashes: Clash[];
  confirmations: AgentConfirmation[];
};

export const agentRequestIdParamsSchema = z.object({ id: z.uuid() });

/** What Undo did not put back. */
export type LeftAlone = {
  title: string;
  /** "changed": the creator changed or deleted it since. "past": its old time is already over. */
  reason: "changed" | "past";
};

export type UndoResult = { leftAlone: LeftAlone[] };
