import { AUTH_MESSAGES, type PublicUser } from "@purplemerit/shared";
import { AppError } from "../../../lib/AppError.js";
import { generateOtpCode, hmacSha256 } from "../../../lib/crypto.js";
import type { OtpRepository } from "./otp.repository.js";
import type { SessionService, StartedSession } from "../session/session.service.js";
import { toPublicUser } from "../../users/toPublicUser.js";
import type { UsersRepository } from "../../users/users.repository.js";

const COOLDOWN_MS = 30_000;
const HOUR_MS = 60 * 60 * 1000;
const EXPIRY_MS = 5 * 60 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

export type OtpService = {
  send(phoneE164: string): Promise<{ code: string }>;
  verify(phoneE164: string, code: string): Promise<{ user: PublicUser; session: StartedSession }>;
};

export function createOtpService(deps: {
  otp: OtpRepository;
  users: UsersRepository;
  sessions: SessionService;
  secret: string;
  demoCode?: string;
  /** Limits demoCode to this E.164 number; without it, demoCode is used for every number. */
  demoPhone?: string;
  now: () => Date;
  log: (msg: string) => void;
}): OtpService {
  const hash = (phone: string, code: string) => hmacSha256(deps.secret, `${phone}:${code}`);

  return {
    async send(phone) {
      const at = deps.now();
      const latest = await deps.otp.latest(phone);
      if (latest && at.getTime() - latest.createdAt.getTime() < COOLDOWN_MS) {
        throw new AppError(429, "OTP_COOLDOWN");
      }
      const sent = await deps.otp.countSince(phone, new Date(at.getTime() - HOUR_MS));
      if (sent >= MAX_SENDS_PER_HOUR) throw new AppError(429, "RATE_LIMITED");

      const code =
        deps.demoCode && (!deps.demoPhone || phone === deps.demoPhone) ? deps.demoCode : generateOtpCode();
      await deps.otp.create({
        phone,
        codeHash: hash(phone, code),
        expiresAt: new Date(at.getTime() + EXPIRY_MS),
      });
      deps.log(`OTP for ${phone}: ${code}`);
      return { code };
    },

    async verify(phone, code) {
      const at = deps.now();
      const latest = await deps.otp.latest(phone);
      if (!latest || latest.consumedAt || latest.expiresAt.getTime() <= at.getTime()) {
        throw new AppError(400, "OTP_EXPIRED");
      }
      if (latest.attempts >= MAX_ATTEMPTS) throw new AppError(400, "OTP_TOO_MANY_ATTEMPTS");
      if (hash(phone, code) !== latest.codeHash) {
        await deps.otp.incrementAttempts(latest.id);
        throw new AppError(400, "OTP_MISMATCH", AUTH_MESSAGES.otpMismatch);
      }
      await deps.otp.consume(latest.id, at);

      let user = await deps.users.findByPhone(phone);
      if (!user) {
        try {
          user = await deps.users.createWithPhone(phone);
        } catch (error) {
          // Concurrent verify may have created the user first.
          user = await deps.users.findByPhone(phone);
          if (!user) throw error;
        }
      }
      const session = await deps.sessions.start(user.id);
      return { user: toPublicUser(user), session };
    },
  };
}
