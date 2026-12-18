import { generateToken, sha256 } from "../../../lib/crypto.js";
import type { UsersRepository } from "../../users/users.repository.js";
import type { PasswordResetRepository } from "./passwordReset.repository.js";

const RESET_TTL_MS = 30 * 60 * 1000;

export type PasswordResetService = {
  requestReset(email: string): Promise<void>;
};

type Deps = {
  users: Pick<UsersRepository, "findByEmail">;
  resets: PasswordResetRepository;
  webOrigin: string;
  now: () => Date;
  log: (message: string) => void;
};

export function createPasswordResetService(deps: Deps): PasswordResetService {
  return {
    async requestReset(rawEmail) {
      const email = rawEmail.trim().toLowerCase();
      const user = await deps.users.findByEmail(email);
      if (!user) return;
      const token = generateToken();
      await deps.resets.create({
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(deps.now().getTime() + RESET_TTL_MS),
      });
      deps.log(`Password reset link for ${email}: ${deps.webOrigin}/reset-password?token=${token}`);
    },
  };
}
