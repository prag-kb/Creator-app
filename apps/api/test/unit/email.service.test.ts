import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { login, lookup, register } from "../../src/modules/auth/email/email.service.js";
import { closeDb, resetDb } from "../helpers/db.js";

beforeEach(resetDb);
afterAll(closeDb);

describe("email auth service", () => {
  it("normalises email case and spaces", async () => {
    const { user } = await register(" Aanya@Example.com ", "Creator@123");
    expect(user.email).toBe("aanya@example.com");
    expect(await lookup("aanya@example.com")).toEqual({ email: "aanya@example.com", exists: true });
    expect((await lookup("  AANYA@example.com ")).exists).toBe(true);
    const loggedIn = await login(" Aanya@Example.com ", "Creator@123");
    expect(loggedIn.user.email).toBe("aanya@example.com");
  });

  it("login with unknown email throws INCORRECT_PASSWORD", async () => {
    await expect(login("nobody@example.com", "Creator@123")).rejects.toMatchObject({
      status: 401,
      code: "INCORRECT_PASSWORD",
    });
  });

  it("login with wrong password throws INCORRECT_PASSWORD", async () => {
    await register("aanya@example.com", "Creator@123");
    await expect(login("aanya@example.com", "Wrong@1234")).rejects.toMatchObject({
      status: 401,
      code: "INCORRECT_PASSWORD",
    });
  });

  it("register duplicate throws EMAIL_TAKEN", async () => {
    await register("aanya@example.com", "Creator@123");
    await expect(register("AANYA@example.com", "Creator@123")).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_TAKEN",
    });
  });
});
