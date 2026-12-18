import { prisma } from "../../../db/prisma.js";

export type PasswordResetRepository = {
  create(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
};

export const passwordResetRepository: PasswordResetRepository = {
  async create({ userId, tokenHash, expiresAt }) {
    await prisma.passwordReset.create({ data: { userId, tokenHash, expiresAt } });
  },
};
