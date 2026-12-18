import { beforeEach, describe, expect, it } from "vitest";
import { phoneFormSchema, toE164 } from "@purplemerit/shared";
import { createOtpService, type OtpService } from "../../src/modules/auth/otp/otp.service.js";
import { createSessionService } from "../../src/modules/auth/session/session.service.js";
import { createClock, createFakeOtp, createFakeSessions, createFakeUsers, type Clock } from "../helpers/fakes.js";

const PHONE = "+919876543210";
let clock: Clock;
let users: ReturnType<typeof createFakeUsers>;
let otpRows: ReturnType<typeof createFakeOtp>;
let logs: string[];

function build(demoCode?: string, demoPhone?: string): OtpService {
  return createOtpService({
    otp: otpRows,
    users,
    sessions: createSessionService({ sessions: createFakeSessions(), now: clock.now }),
    secret: "x".repeat(32),
    demoCode,
    demoPhone,
    now: clock.now,
    log: (msg) => logs.push(msg),
  });
}

beforeEach(() => {
  clock = createClock();
  users = createFakeUsers();
  otpRows = createFakeOtp(clock.now);
  logs = [];
});

describe("otp service", () => {
  it("demo code is used only for the demo phone when one is set", async () => {
    const otp = build("100100", PHONE);
    await expect(otp.send(PHONE)).resolves.toEqual({ code: "100100" });
    const other = await otp.send("+919812345678");
    expect(other.code).toMatch(/^\d{6}$/);
    expect(other.code).not.toBe("100100");
  });

  it("all accepted phone formats map to one E.164 number", () => {
    const formats = ["9876543210", "+919876543210", "919876543210", "+91 98765 43210"];
    const results = formats.map((phone) => toE164(phoneFormSchema.parse({ phone }).phone));
    expect(new Set(results)).toEqual(new Set([PHONE]));
  });

  it("second send within 30s throws OTP_COOLDOWN", async () => {
    const otp = build();
    await otp.send(PHONE);
    clock.advance(29_000);
    await expect(otp.send(PHONE)).rejects.toMatchObject({ status: 429, code: "OTP_COOLDOWN" });
  });

  it("send after 30s works", async () => {
    const otp = build();
    await otp.send(PHONE);
    clock.advance(30_000);
    await expect(otp.send(PHONE)).resolves.toHaveProperty("code");
  });

  it("6th send within an hour throws RATE_LIMITED", async () => {
    const otp = build();
    for (let i = 0; i < 5; i++) {
      await otp.send(PHONE);
      clock.advance(31_000);
    }
    await expect(otp.send(PHONE)).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
  });

  it("demo code is issued when set", async () => {
    const otp = build("482916");
    const { code } = await otp.send(PHONE);
    expect(code).toBe("482916");
    const { user } = await otp.verify(PHONE, "482916");
    expect(user.phone).toBe(PHONE);
  });

  it("wrong code increments attempts and throws OTP_MISMATCH", async () => {
    const otp = build("482916");
    await otp.send(PHONE);
    await expect(otp.verify(PHONE, "000000")).rejects.toMatchObject({ status: 400, code: "OTP_MISMATCH" });
    expect(otpRows.rows[0]!.attempts).toBe(1);
  });

  it("after 5 wrong attempts throws OTP_TOO_MANY_ATTEMPTS even with the right code", async () => {
    const otp = build("482916");
    await otp.send(PHONE);
    for (let i = 0; i < 5; i++) {
      await expect(otp.verify(PHONE, "000000")).rejects.toMatchObject({ code: "OTP_MISMATCH" });
    }
    await expect(otp.verify(PHONE, "482916")).rejects.toMatchObject({ status: 400, code: "OTP_TOO_MANY_ATTEMPTS" });
  });

  it("code older than 5 minutes throws OTP_EXPIRED", async () => {
    const otp = build("482916");
    await otp.send(PHONE);
    clock.advance(5 * 60 * 1000 + 1);
    await expect(otp.verify(PHONE, "482916")).rejects.toMatchObject({ status: 400, code: "OTP_EXPIRED" });
  });

  it("used code can't be reused (OTP_EXPIRED)", async () => {
    const otp = build("482916");
    await otp.send(PHONE);
    await otp.verify(PHONE, "482916");
    await expect(otp.verify(PHONE, "482916")).rejects.toMatchObject({ code: "OTP_EXPIRED" });
  });

  it("first verify creates the user, second verify reuses it", async () => {
    const otp = build("482916");
    await otp.send(PHONE);
    const first = await otp.verify(PHONE, "482916");
    clock.advance(31_000);
    await otp.send(PHONE);
    const second = await otp.verify(PHONE, "482916");
    expect(second.user.id).toBe(first.user.id);
    expect(users.all).toHaveLength(1);
  });
});
