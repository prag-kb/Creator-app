/**
 * Onboarding API calls, used through `useFetch`.
 *
 * PLUGS: every function here is MOCKED with the real endpoint's shape. In the API phase only the
 * bodies change (see TODO.md). The "server" for now is sessionStorage, so 3g can read what 3f saved.
 */

import type { SiteTheme } from "@/features/creator-site";
import type { ProfileFormValues } from "../zSchema";

const MOCK_LATENCY_MS = 300;
export const SAVED_PROFILE_KEY = "pm.onboarding.profile";

/** Usernames the mock treats as taken (Figma's "Username taken" frame uses "aanya"). */
const DEMO_TAKEN_USERNAMES = new Set(["aanya"]);

export type SavedProfile = Omit<ProfileFormValues, "avatar"> & { avatarDataUrl: string | null };
export type UsernameCheck = { username: string; available: boolean; suggestions: string[] };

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

/**
 * PLUG — GET /api/username/check?u= : is the username free? If not, suggestions built from the
 * name (Figma: aanya.kapoor, aanya_k, itsaanya).
 */
export async function checkUsername(
  username: string,
  name: { firstName: string; lastName: string },
): Promise<UsernameCheck> {
  await mockDelay();
  const available = !DEMO_TAKEN_USERNAMES.has(username);
  const first = name.firstName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const last = name.lastName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = first || username;
  const suggestions = available
    ? []
    : [last ? `${base}.${last}` : `${base}.creator`, last ? `${base}_${last[0]}` : `${base}_1`, `its${base}`].filter(
        (option) => !DEMO_TAKEN_USERNAMES.has(option),
      );
  return { username, available, suggestions };
}

/** PLUG — POST /api/profile/avatar (multipart): upload the cropped photo. Called by "Save Photo". */
export async function uploadAvatar(file: File): Promise<{ file: File }> {
  await mockDelay();
  return { file };
}

/** PLUG — PATCH /api/profile: save names + username (the photo was uploaded on "Save Photo"). (3f -> 3g) */
export async function saveProfile(values: ProfileFormValues) {
  await mockDelay();
  const { avatar, ...profile } = values;
  const saved: SavedProfile = { ...profile, avatarDataUrl: await fileToDataUrl(avatar) };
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

/** PLUG — PATCH /api/site: the colour and font picked on 3g. */
export async function saveSiteTheme(theme: SiteTheme) {
  await mockDelay();
  return theme;
}
