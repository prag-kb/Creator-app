"use client";

import { useEffect } from "react";
import type { MeResponse } from "@purplemerit/shared";
import { useFetch } from "@/hooks/useFetch";
import { getMe } from "@/api/onboardingApi";

export function useMe(): MeResponse | null {
  const { data, execute } = useFetch(getMe);
  useEffect(() => {
    void execute();
  }, [execute]);
  return data;
}
