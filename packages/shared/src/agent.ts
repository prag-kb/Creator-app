import { z } from "zod";

export const agentRequestIdParamsSchema = z.object({ id: z.uuid() });

/** What Undo did not put back. */
export type LeftAlone = {
  title: string;
  /** "changed": the creator changed or deleted it since. "past": its old time is already over. */
  reason: "changed" | "past";
};

export type UndoResult = { leftAlone: LeftAlone[] };
