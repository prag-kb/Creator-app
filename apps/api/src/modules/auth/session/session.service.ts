import { generateToken, sha256 } from "../../../lib/crypto.js";
import { now } from "../../../lib/clock.js";
import { SESSION_TTL_MS } from "../../../lib/sessionCookie.js";
import { sessionRepository, type SessionRepository } from "./session.repository.js";

export type StartedSession = { token: string; expiresAt: Date };

export type SessionService = {
  start(userId: string): Promise<StartedSession>;
  resolve(token: string): Promise<string | null>;
  end(token: string): Promise<void>;
};

export function createSessionService(deps: {
  sessions: SessionRepository;
  now: () => Date;
}): SessionService {
  return {
    async start(userId) {
      const token = generateToken();
      const expiresAt = new Date(deps.now().getTime() + SESSION_TTL_MS);
      await deps.sessions.create({ userId, tokenHash: sha256(token), expiresAt });
      return { token, expiresAt };
    },
    async resolve(token) {
      const session = await deps.sessions.findActive(sha256(token), deps.now());
      return session?.userId ?? null;
    },
    async end(token) {
      await deps.sessions.deleteByTokenHash(sha256(token));
    },
  };
}

export const sessionService: SessionService = createSessionService({
  sessions: sessionRepository,
  now,
});
