import { AUTH_MESSAGES } from "@purplemerit/shared";
import { env } from "../../../config/env.js";
import { AppError } from "../../../lib/AppError.js";
import { generateOtpCode, hmacSha256 } from "../../../lib/crypto.js";
import { createUserWithPhone, findUserByPhone, toPublicUser } from "../../users/users.repository.js";
import { startSession } from "../session/session.service.js";
import { addWrongAttempt, countCodesSince, findLatestCode, markCodeUsed, saveCode } from "./otp.repository.js";

const COOLDOWN_MS = 30 * 1000;
const EXPIRY_MS = 5 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MAX_CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

function hashCode(phone: string, code: string) {
  return hmacSha256(env.OTP_SECRET, `${phone}:${code}`);
}

// The demo code works for the demo phone, or for every phone when no demo phone is set.
function createCode(phone: string) {
  const isDemoPhone = !env.OTP_DEMO_PHONE || phone === env.OTP_DEMO_PHONE;
  if (env.OTP_DEMO_CODE && isDemoPhone) return env.OTP_DEMO_CODE;
  return generateOtpCode();
}

export async function sendCode(phone: string) {
  const now = Date.now();

  const latest = await findLatestCode(phone);
  if (latest && now - latest.createdAt.getTime() < COOLDOWN_MS) {
    throw new AppError(429, "OTP_COOLDOWN");
  }

  const sentThisHour = await countCodesSince(phone, new Date(now - HOUR_MS));
  if (sentThisHour >= MAX_CODES_PER_HOUR) {
    throw new AppError(429, "RATE_LIMITED");
  }

  const code = createCode(phone);
  await saveCode(phone, hashCode(phone, code), new Date(now + EXPIRY_MS));
  console.log(`OTP for ${phone}: ${code}`); // no SMS is sent, so read the code here
  return code;
}

export async function verifyCode(phone: string, code: string) {
  const latest = await findLatestCode(phone);
  if (!latest || latest.consumedAt || latest.expiresAt.getTime() <= Date.now()) {
    throw new AppError(400, "OTP_EXPIRED");
  }
  if (latest.attempts >= MAX_ATTEMPTS) {
    throw new AppError(400, "OTP_TOO_MANY_ATTEMPTS");
  }
  if (hashCode(phone, code) !== latest.codeHash) {
    await addWrongAttempt(latest.id);
    throw new AppError(400, "OTP_MISMATCH", AUTH_MESSAGES.otpMismatch);
  }

  await markCodeUsed(latest.id);
  const user = (await findUserByPhone(phone)) ?? (await createUserWithPhone(phone));
  const session = await startSession(user.id);
  return { user: toPublicUser(user), session };
}
