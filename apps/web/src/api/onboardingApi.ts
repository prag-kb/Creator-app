
import type { MeResponse, UsernameCheck } from "@creatorapp/shared";
import type { SiteTheme } from "@/lib/siteTheme";
import { apiRequest } from "@/lib/apiRequest";
import type { ProfileFormValues } from "@/schemas/onboarding";
import { user } from "./Url";

export type { UsernameCheck };

export function checkUsername(
  username: string,
  name: { firstName: string; lastName: string },
  signal?: AbortSignal,
): Promise<UsernameCheck> {
  return apiRequest<UsernameCheck>(user.checkUsername, {
    query: { u: username, first: name.firstName, last: name.lastName },
    signal,
  });
}

export async function uploadAvatar(file: File): Promise<{ file: File; avatarUrl: string }> {
  const formData = new FormData();
  formData.append("avatar", file);
  const { avatarUrl } = await apiRequest<{ avatarUrl: string }>(user.avatar, { method: "POST", formData });
  return { file, avatarUrl };
}

export function saveProfile(values: ProfileFormValues): Promise<{ username: string }> {
  const { firstName, lastName, username } = values;
  return apiRequest<{ username: string }>(user.profile, { method: "PATCH", json: { firstName, lastName, username } });
}

export function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>(user.me);
}

export function saveSiteTheme(theme: SiteTheme): Promise<SiteTheme> {
  return apiRequest<SiteTheme>(user.site, { method: "PATCH", json: theme });
}
