import type { MeResponse, SiteTheme } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import { avatarUrlFor } from "../profile/avatar.js";
import type { MeRepository } from "./me.repository.js";

export function createMeService(deps: { me: MeRepository }) {
  return {
    async getMe(userId: string): Promise<MeResponse> {
      const u = await deps.me.findMe(userId);
      if (!u) throw new AppError(401, "UNAUTHENTICATED");
      const profile =
        u.profileCompletedAt && u.firstName && u.lastName && u.username
          ? {
              firstName: u.firstName,
              lastName: u.lastName,
              username: u.username,
              avatarUrl: u.avatarUpdatedAt ? avatarUrlFor(u.id, u.avatarUpdatedAt) : null,
            }
          : null;
      return {
        user: { id: u.id, email: u.email, phone: u.phone },
        profile,
        site: u.site as SiteTheme | null,
      };
    },
  };
}

export type MeService = ReturnType<typeof createMeService>;
