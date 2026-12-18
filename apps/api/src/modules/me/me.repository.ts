import { prisma } from "../../db/prisma.js";

type MeRecord = {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  profileCompletedAt: Date | null;
  avatarUpdatedAt: Date | null;
  site: { colorId: string; fontId: string } | null;
};

export type MeRepository = { findMe(userId: string): Promise<MeRecord | null> };

export const meRepository: MeRepository = {
  async findMe(userId) {
    const u = await prisma.user.findUnique({
      where: { id: userId },
      include: { avatar: { select: { updatedAt: true } }, site: true },
    });
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      phone: u.phone,
      firstName: u.firstName,
      lastName: u.lastName,
      username: u.username,
      profileCompletedAt: u.profileCompletedAt,
      avatarUpdatedAt: u.avatar?.updatedAt ?? null,
      site: u.site ? { colorId: u.site.colorId, fontId: u.site.fontId } : null,
    };
  },
};
