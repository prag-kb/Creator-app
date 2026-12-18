/** Onboarding API calls, used through `useFetch`. Each throws `Error(code)` on failure (see `apiRequest`). */

import type { MeResponse, UsernameCheck } from "@purplemerit/shared";
import type { SiteTheme } from "@/lib/siteTheme";
import { apiRequest } from "@/lib/apiRequest";
import type { ProfileFormValues } from "@/schemas/onboarding";

export type { UsernameCheck };

/** GET /api/username/check — is the username free? If not, suggestions built from the name. */
export function checkUsername(
  username: string,
  name: { firstName: string; lastName: string },
  signal?: AbortSignal,
): Promise<UsernameCheck> {
  return apiRequest<UsernameCheck>("/api/username/check", {
    query: { u: username, first: name.firstName, last: name.lastName },
    signal,
  });
}

/** POST /api/profile/avatar (multipart): upload the cropped photo. Called by "Save Photo". */
export async function uploadAvatar(file: File): Promise<{ file: File; avatarUrl: string }> {
  const formData = new FormData();
  formData.append("avatar", file);
  const { avatarUrl } = await apiRequest<{ avatarUrl: string }>("/api/profile/avatar", { method: "POST", formData });
  return { file, avatarUrl };
}

/** PATCH /api/profile: save names + username (the photo was uploaded on "Save Photo"). (3f -> 3g) */
export function saveProfile(values: ProfileFormValues): Promise<{ username: string }> {
  const { firstName, lastName, username } = values;
  return apiRequest<{ username: string }>("/api/profile", { method: "PATCH", json: { firstName, lastName, username } });
}

/** GET /api/me — the signed-in user, their saved profile and site theme. */
export function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>("/api/me");
}

/** PATCH /api/site: the colour and font picked on 3g. */
export function saveSiteTheme(theme: SiteTheme): Promise<SiteTheme> {
  return apiRequest<SiteTheme>("/api/site", { method: "PATCH", json: theme });
}
