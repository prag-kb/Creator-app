"use client";

import { useEffect } from "react";
import type { MeResponse } from "@purplemerit/shared";
import { useFetch } from "@/hooks/useFetch";
import { getMe } from "@/api/onboardingApi";

/**
 * The signed-in user's saved profile and site (GET /api/me), fetched once on mount. Null while
 * loading and when the call fails (for example a stale session cookie); the page then shows
 * Figma's demo values.
 */
export function useMe(): MeResponse | null {
  const { data, execute } = useFetch(getMe);
  useEffect(() => {
    void execute();
  }, [execute]);
  return data;
}
