"use client";

import { useMemo, useSyncExternalStore } from "react";
import { SAVED_PROFILE_KEY, readSavedProfile } from "../api/onboardingApi";

const noSubscription = () => () => {};

/**
 * The profile saved on 3f (username, name, cropped avatar). Null on the server and when 3f
 * wasn't completed in this browser session; the page then shows Figma's demo values.
 */
export function useSavedProfile() {
  const raw = useSyncExternalStore(
    noSubscription,
    () => sessionStorage.getItem(SAVED_PROFILE_KEY),
    () => null,
  );
  return useMemo(() => readSavedProfile(raw), [raw]);
}
