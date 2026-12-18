import { describe, expect, it } from "vitest";
import { SESSION_TTL_MS } from "../../src/lib/sessionCookie.js";
import { createSessionService } from "../../src/modules/auth/session/session.service.js";
import { createClock, createFakeSessions } from "../helpers/fakes.js";

describe("session service", () => {
  it("resolve returns null after expiry", async () => {
    const clock = createClock();
    const service = createSessionService({ sessions: createFakeSessions(), now: clock.now });
    const { token } = await service.start("user-1");
    expect(await service.resolve(token)).toBe("user-1");
    clock.advance(SESSION_TTL_MS + 1);
    expect(await service.resolve(token)).toBeNull();
  });

  it("end makes resolve return null", async () => {
    const service = createSessionService({ sessions: createFakeSessions(), now: createClock().now });
    const { token } = await service.start("user-1");
    await service.end(token);
    expect(await service.resolve(token)).toBeNull();
  });
});
