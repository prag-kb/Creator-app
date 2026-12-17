/**
 * Onboarding API calls, used through `useFetch`. MOCKED until the Express API exists:
 * the "server" is sessionStorage, so 3g can read what 3f saved (even after a refresh).
 */

import type { SiteTheme } from "@/features/creator-site";
import type { ProfileFormValues } from "../zSchema";

const MOCK_LATENCY_MS = 300;
export const SAVED_PROFILE_KEY = "pm.onboarding.profile";

export type SavedProfile = ProfileFormValues & { avatarDataUrl: string | null };

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the photo."));
    reader.readAsDataURL(file);
  });
}

/** PATCH /api/profile (+ POST /api/profile/avatar when a photo is picked). (3f -> 3g) */
export async function saveProfile(values: ProfileFormValues & { avatar: File | null }) {
  await mockDelay();
  const { avatar, ...profile } = values;
  const saved: SavedProfile = { ...profile, avatarDataUrl: avatar ? await fileToDataUrl(avatar) : null };
  sessionStorage.setItem(SAVED_PROFILE_KEY, JSON.stringify(saved));
  return { username: saved.username };
}

/** GET /api/me — the profile 3f saved, or null if 3f wasn't completed in this session. */
export function readSavedProfile(raw: string | null): SavedProfile | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedProfile;
  } catch {
    return null;
  }
}

/** PATCH /api/site — the colour and font picked on 3g. */
export async function saveSiteTheme(theme: SiteTheme) {
  await mockDelay();
  return theme;
}
