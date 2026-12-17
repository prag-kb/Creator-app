/**
 * Onboarding API calls, used through `useFetch`. MOCKED until the Express API exists.
 */

import type { ProfileFormValues } from "../zSchema";

const MOCK_LATENCY_MS = 300;

/** PATCH /api/profile (+ POST /api/profile/avatar when a photo is picked). (3f -> 3g) */
export async function saveProfile(values: ProfileFormValues & { avatar: File | null }) {
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  return { username: values.username };
}
