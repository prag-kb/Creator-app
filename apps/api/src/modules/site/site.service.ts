import type { SiteTheme } from "@purplemerit/shared";
import type { SiteRepository } from "./site.repository.js";

export type SiteService = {
  saveTheme(userId: string, theme: SiteTheme): Promise<SiteTheme>;
};

export function createSiteService(deps: { site: SiteRepository; now: () => Date }): SiteService {
  return {
    async saveTheme(userId, theme) {
      await deps.site.upsert(userId, theme, deps.now());
      return { colorId: theme.colorId, fontId: theme.fontId };
    },
  };
}
