import { PROFILE_MESSAGES, type ProfileFields, type UsernameCheck } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import { avatarUrlFor, detectImageType } from "./avatar.js";
import type { ProfileRepository, StoredAvatar } from "./profile.repository.js";

type Deps = { profile: ProfileRepository; now: () => Date };

export function createProfileService({ profile, now }: Deps) {
  return {
    async checkUsername(
      userId: string,
      rawUsername: string,
      name: { first: string; last: string },
    ): Promise<UsernameCheck> {
      const username = rawUsername.trim().toLowerCase();
      const first = name.first.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      const last = name.last.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      const base = first || username;
      const candidates = [
        last ? `${base}.${last}` : `${base}.creator`,
        last ? `${base}_${last[0]}` : `${base}_1`,
        `its${base}`,
      ];
      const taken = await profile.usernamesTaken([username, ...candidates], userId);
      const available = !taken.has(username);
      return {
        username,
        available,
        suggestions: available ? [] : candidates.filter((option) => !taken.has(option)),
      };
    },

    async saveAvatar(userId: string, file: { buffer: Buffer; size: number }): Promise<{ avatarUrl: string }> {
      const mime = detectImageType(file.buffer);
      if (!mime) throw new AppError(415, "AVATAR_WRONG_TYPE", PROFILE_MESSAGES.photoWrongType);
      const { updatedAt } = await profile.upsertAvatar(userId, { mime, bytes: file.buffer, size: file.size });
      return { avatarUrl: avatarUrlFor(userId, updatedAt) };
    },

    getAvatar(userId: string): Promise<StoredAvatar | null> {
      return profile.getAvatar(userId);
    },

    async saveProfile(userId: string, fields: ProfileFields): Promise<{ username: string }> {
      if (!(await profile.hasAvatar(userId))) {
        throw new AppError(400, "AVATAR_REQUIRED", PROFILE_MESSAGES.photoRequired);
      }
      await profile.saveProfile(userId, fields, now());
      return { username: fields.username };
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
