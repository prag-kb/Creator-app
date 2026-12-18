import { prisma } from "../../../db/prisma.js";

export type SessionRepository = {
  create(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findActive(tokenHash: string, now: Date): Promise<{ userId: string } | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
};

export const sessionRepository: SessionRepository = {
  async create({ userId, tokenHash, expiresAt }) {
    await prisma.session.create({ data: { userId, tokenHash, expiresAt } });
  },
  async findActive(tokenHash, now) {
    const session = await prisma.session.findFirst({
      where: { tokenHash, expiresAt: { gt: now } },
      select: { userId: true },
    });
    return session;
  },
  async deleteByTokenHash(tokenHash) {
    await prisma.session.deleteMany({ where: { tokenHash } });
  },
};
