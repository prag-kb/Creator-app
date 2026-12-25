import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_TTL_MS } from "../../src/lib/sessionCookie.js";
import { endSession, findSessionUserId, startSession } from "../../src/modules/auth/session/session.service.js";
import { freezeClock, moveClock } from "../helpers/clock.js";
import { closeDb, createUser, resetDb } from "../helpers/db.js";

beforeEach(resetDb);
afterEach(() => {
  vi.useRealTimers();
});
afterAll(closeDb);

describe("session service", () => {
  it("a session stops working after it expires", async () => {
    freezeClock();
    const userId = await createUser();
    const { token } = await startSession(userId);
    expect(await findSessionUserId(token)).toBe(userId);
    moveClock(SESSION_TTL_MS + 1);
    expect(await findSessionUserId(token)).toBeNull();
  });

  it("a session stops working after it is ended", async () => {
    const { token } = await startSession(await createUser());
    await endSession(token);
    expect(await findSessionUserId(token)).toBeNull();
  });
});
