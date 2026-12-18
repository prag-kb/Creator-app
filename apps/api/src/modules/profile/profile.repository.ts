import { PROFILE_MESSAGES, type ProfileFields } from "@purplemerit/shared";
import { prisma } from "../../db/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/AppError.js";

export type StoredAvatar = { mime: string; bytes: Buffer; updatedAt: Date };

export type ProfileRepository = {
  usernamesTaken(candidates: string[], exceptUserId: string): Promise<Set<string>>;
  upsertAvatar(userId: string, avatar: { mime: string; bytes: Buffer; size: number }): Promise<{ updatedAt: Date }>;
  getAvatar(userId: string): Promise<StoredAvatar | null>;
  hasAvatar(userId: string): Promise<boolean>;
  saveProfile(userId: string, fields: ProfileFields, completedAt: Date): Promise<void>;
};

export const profileRepository: ProfileRepository = {
  async usernamesTaken(candidates, exceptUserId) {
    const rows = await prisma.user.findMany({
      where: { username: { in: candidates }, id: { not: exceptUserId } },
      select: { username: true },
    });
    return new Set(rows.flatMap((row) => (row.username ? [row.username] : [])));
  },

  async upsertAvatar(userId, { mime, bytes, size }) {
    const data = { mime, bytes: new Uint8Array(bytes), size };
    const row = await prisma.avatar.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
      select: { updatedAt: true },
    });
    return { updatedAt: row.updatedAt };
  },

  async getAvatar(userId) {
    const row = await prisma.avatar.findUnique({ where: { userId } });
    return row ? { mime: row.mime, bytes: Buffer.from(row.bytes), updatedAt: row.updatedAt } : null;
  },

  async hasAvatar(userId) {
    return (await prisma.avatar.count({ where: { userId } })) > 0;
  },

  async saveProfile(userId, fields, completedAt) {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: {
          firstName: fields.firstName,
          lastName: fields.lastName,
          username: fields.username,
          profileCompletedAt: completedAt,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "USERNAME_TAKEN", PROFILE_MESSAGES.usernameTaken);
      }
      throw error;
    }
  },
};
