import type { PoolClient } from "pg";
import type { LeftAlone, UndoResult } from "@creatorapp/shared";
import { withTransaction } from "../../db/pool.js";
import { AppError } from "../../lib/AppError.js";
import { eventsService } from "../events/index.js";
import {
  AVAILABILITY_TITLE,
  deleteAddedEvent,
  findItems,
  restoreAvailability,
  restoreCall,
  restoreEvent,
  saveActions,
  takeActions,
  type Action,
  type Item,
} from "./actions.repository.js";

// Makes a change and saves what is different after it, including things the clash rules moved.
export async function recordChange(userId: string, requestId: string, change: () => Promise<unknown>) {
  await eventsService.arrange(userId, new Date()); // a move that was already due is not part of this change
  const before = await findItems(userId);
  try {
    await change();
  } finally {
    // Also when the change stopped halfway, so Undo can reverse the part that was saved.
    await saveActions(userId, requestId, findDifferences(before, await findItems(userId)));
  }
}

// Reverses everything one request changed, from the last change to the first.
export async function undoRequest(userId: string, requestId: string, now = new Date()): Promise<UndoResult> {
  const leftAlone = new Map<string, LeftAlone>();

  await withTransaction(async (client) => {
    const actions = await takeActions(userId, requestId, now, client);
    if (actions.length === 0) throw new AppError(404, "NOT_FOUND");

    for (const action of actions) {
      const problem = await undoAction(userId, action, now, client);
      if (problem) leftAlone.set(action.itemId, { title: titleOf(action), reason: problem });
      else leftAlone.delete(action.itemId);
    }
  });

  await eventsService.arrange(userId, now); // something else may be at the old time by now
  return { leftAlone: [...leftAlone.values()] };
}

// Returns why the item was left alone, or null when it is back to how it was.
async function undoAction(userId: string, action: Action, now: Date, client: PoolClient): Promise<LeftAlone["reason"] | null> {
  const { itemId } = action;
  let isUndone: boolean;

  if (action.kind === "availability") {
    isUndone = await restoreAvailability(userId, action.before, action.after, client);
  } else if (action.before && new Date(action.before.ends_at) <= now) {
    return "past";
  } else if (action.kind === "call") {
    isUndone = await restoreCall(userId, itemId, action.before, client);
  } else if (action.before) {
    isUndone = await restoreEvent(userId, itemId, action.before, action.after, client);
  } else {
    isUndone = await deleteAddedEvent(userId, itemId, action.after, client);
  }
  return isUndone ? null : "changed";
}

function findDifferences(before: Item[], after: Item[]) {
  const old = new Map(before.map((item) => [item.itemId, item.state]));
  return after
    .filter(({ itemId, state }) => JSON.stringify(old.get(itemId)) !== JSON.stringify(state))
    .filter(({ kind, itemId }) => kind !== "call" || old.has(itemId)) // the agent never adds a call
    .map(({ kind, itemId, state }) => ({ kind, itemId, before: old.get(itemId) ?? null, after: state }) as Action);
}

function titleOf(action: Action) {
  return action.kind === "availability" ? AVAILABILITY_TITLE : action.after.title;
}
