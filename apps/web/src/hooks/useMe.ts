"use client";

import { getMe } from "@/api/onboardingApi";
import { useLoad } from "@/hooks/useLoad";

// The signed-in user, or null while loading.
export function useMe() {
  const { data } = useLoad(getMe);
  return data;
}
