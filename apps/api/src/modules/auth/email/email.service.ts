import { AUTH_MESSAGES, type PublicUser } from "@purplemerit/shared";
import { AppError } from "../../../lib/AppError.js";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "../../../lib/crypto.js";
import type { SessionService, StartedSession } from "../session/session.service.js";
import { toPublicUser } from "../../users/toPublicUser.js";
import type { UsersRepository } from "../../users/users.repository.js";

type AuthResult = { user: PublicUser; session: StartedSession };

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function createAuthService(deps: { users: UsersRepository; sessions: SessionService }) {
  return {
    async lookup(email: string): Promise<{ email: string; exists: boolean }> {
      const normalized = normalizeEmail(email);
      const user = await deps.users.findByEmail(normalized);
      return { email: normalized, exists: user !== null };
    },

    async register(input: { email: string; password: string }): Promise<AuthResult> {
      const email = normalizeEmail(input.email);
      const passwordHash = await hashPassword(input.password);
      const user = await deps.users.createWithEmail({ email, passwordHash });
      const session = await deps.sessions.start(user.id);
      return { user: toPublicUser(user), session };
    },

    async login(input: { email: string; password: string }): Promise<AuthResult> {
      const email = normalizeEmail(input.email);
      const user = await deps.users.findByEmail(email);
      const hash = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
      const ok = await verifyPassword(hash, input.password);
      if (!user || !user.passwordHash || !ok) {
        throw new AppError(401, "INCORRECT_PASSWORD", AUTH_MESSAGES.incorrectPassword);
      }
      const session = await deps.sessions.start(user.id);
      return { user: toPublicUser(user), session };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
