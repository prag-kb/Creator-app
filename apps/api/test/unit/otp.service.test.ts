import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { phoneFormSchema, toE164 } from "@purplemerit/shared";
import { env } from "../../src/config/env.js";
import { query } from "../../src/db/pool.js";
import { sendCode, verifyCode } from "../../src/modules/auth/otp/otp.service.js";
import { freezeClock, moveClock } from "../helpers/clock.js";
import { closeDb, resetDb } from "../helpers/db.js";

const PHONE = "+919876543210";

beforeEach(async () => {
  await resetDb();
  freezeClock();
  vi.spyOn(console, "log").mockImplementation(() => {});
  useDemoCode(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(closeDb);

function useDemoCode(code?: string, phone?: string) {
  env.OTP_DEMO_CODE = code;
  env.OTP_DEMO_PHONE = phone;
}

describe("otp service", () => {
  it("demo code is used only for the demo phone when one is set", async () => {
    useDemoCode("100100", PHONE);
    await expect(sendCode(PHONE)).resolves.toBe("100100");
    const other = await sendCode("+919812345678");
    expect(other).toMatch(/^\d{6}$/);
    expect(other).not.toBe("100100");
  });

  it("all accepted phone formats map to one E.164 number", () => {
    const formats = ["9876543210", "+919876543210", "919876543210", "+91 98765 43210"];
    const results = formats.map((phone) => toE164(phoneFormSchema.parse({ phone }).phone));
    expect(new Set(results)).toEqual(new Set([PHONE]));
  });

  it("second send within 30s throws OTP_COOLDOWN", async () => {
    await sendCode(PHONE);
    moveClock(29_000);
    await expect(sendCode(PHONE)).rejects.toMatchObject({ status: 429, code: "OTP_COOLDOWN" });
  });

  it("send after 30s works", async () => {
    await sendCode(PHONE);
    moveClock(31_000);
    await expect(sendCode(PHONE)).resolves.toMatch(/^\d{6}$/);
  });

  it("6th send within an hour throws RATE_LIMITED", async () => {
    for (let i = 0; i < 5; i++) {
      await sendCode(PHONE);
      moveClock(31_000);
    }
    await expect(sendCode(PHONE)).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
  });

  it("demo code is issued when set", async () => {
    useDemoCode("482916");
    const code = await sendCode(PHONE);
    expect(code).toBe("482916");
    const { user } = await verifyCode(PHONE, "482916");
    expect(user.phone).toBe(PHONE);
  });

  it("wrong code increments attempts and throws OTP_MISMATCH", async () => {
    useDemoCode("482916");
    await sendCode(PHONE);
    await expect(verifyCode(PHONE, "000000")).rejects.toMatchObject({ status: 400, code: "OTP_MISMATCH" });
    const [row] = await query<{ attempts: number }>("SELECT attempts FROM otp_codes");
    expect(row!.attempts).toBe(1);
  });

  it("after 5 wrong attempts throws OTP_TOO_MANY_ATTEMPTS even with the right code", async () => {
    useDemoCode("482916");
    await sendCode(PHONE);
    for (let i = 0; i < 5; i++) {
      await expect(verifyCode(PHONE, "000000")).rejects.toMatchObject({ code: "OTP_MISMATCH" });
    }
    await expect(verifyCode(PHONE, "482916")).rejects.toMatchObject({ status: 400, code: "OTP_TOO_MANY_ATTEMPTS" });
  });

  it("code older than 5 minutes throws OTP_EXPIRED", async () => {
    useDemoCode("482916");
    await sendCode(PHONE);
    moveClock(5 * 60 * 1000 + 1);
    await expect(verifyCode(PHONE, "482916")).rejects.toMatchObject({ status: 400, code: "OTP_EXPIRED" });
  });

  it("used code can't be reused (OTP_EXPIRED)", async () => {
    useDemoCode("482916");
    await sendCode(PHONE);
    await verifyCode(PHONE, "482916");
    await expect(verifyCode(PHONE, "482916")).rejects.toMatchObject({ code: "OTP_EXPIRED" });
  });

  it("first verify creates the user, second verify reuses it", async () => {
    useDemoCode("482916");
    await sendCode(PHONE);
    const first = await verifyCode(PHONE, "482916");
    moveClock(31_000);
    await sendCode(PHONE);
    const second = await verifyCode(PHONE, "482916");
    expect(second.user.id).toBe(first.user.id);
    expect(await query("SELECT id FROM users")).toHaveLength(1);
  });
});
