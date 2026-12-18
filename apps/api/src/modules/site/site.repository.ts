import type { SiteTheme } from "@purplemerit/shared";
import { prisma } from "../../db/prisma.js";

export type SiteRepository = {
  upsert(userId: string, theme: SiteTheme, completedAt: Date): Promise<void>;
};

export const siteRepository: SiteRepository = {
  async upsert(userId, theme, completedAt) {
    await prisma.$transaction([
      prisma.site.upsert({
        where: { userId },
        create: { userId, colorId: theme.colorId, fontId: theme.fontId },
        update: { colorId: theme.colorId, fontId: theme.fontId },
      }),
      prisma.user.update({ where: { id: userId }, data: { siteCompletedAt: completedAt } }),
    ]);
  },
};
