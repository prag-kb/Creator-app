import { beforeEach, describe, expect, it } from "vitest";
import { createAuthService } from "../../src/modules/auth/email/email.service.js";
import { createSessionService } from "../../src/modules/auth/session/session.service.js";
import { createClock, createFakeSessions, createFakeUsers } from "../helpers/fakes.js";

let auth: ReturnType<typeof createAuthService>;

beforeEach(() => {
  const clock = createClock();
  const sessions = createSessionService({ sessions: createFakeSessions(), now: clock.now });
  auth = createAuthService({ users: createFakeUsers(), sessions });
});

describe("email auth service", () => {
  it("normalises email case and spaces", async () => {
    const { user } = await auth.register({ email: " Aanya@Example.com ", password: "Creator@123" });
    expect(user.email).toBe("aanya@example.com");
    expect(await auth.lookup("aanya@example.com")).toEqual({ email: "aanya@example.com", exists: true });
    expect((await auth.lookup("  AANYA@example.com ")).exists).toBe(true);
    const login = await auth.login({ email: " Aanya@Example.com ", password: "Creator@123" });
    expect(login.user.email).toBe("aanya@example.com");
  });

  it("login with unknown email throws INCORRECT_PASSWORD", async () => {
    await expect(auth.login({ email: "nobody@example.com", password: "Creator@123" })).rejects.toMatchObject({
      status: 401,
      code: "INCORRECT_PASSWORD",
    });
  });

  it("login with wrong password throws INCORRECT_PASSWORD", async () => {
    await auth.register({ email: "aanya@example.com", password: "Creator@123" });
    await expect(auth.login({ email: "aanya@example.com", password: "Wrong@1234" })).rejects.toMatchObject({
      status: 401,
      code: "INCORRECT_PASSWORD",
    });
  });

  it("register duplicate throws EMAIL_TAKEN", async () => {
    await auth.register({ email: "aanya@example.com", password: "Creator@123" });
    await expect(auth.register({ email: "AANYA@example.com", password: "Creator@123" })).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_TAKEN",
    });
  });
});
