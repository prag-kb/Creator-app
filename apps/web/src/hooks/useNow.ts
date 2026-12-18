"use client";

import { useEffect, useState } from "react";
import type { Moment } from "moment";
import { demoNow } from "@/constants/bookingsDemo";

/**
 * The demo clock (Figma's date at the real time of day, see demoNow), re-rendering every `intervalMs`
 * (default 30s), so countdowns ("Starts in 8 min") and call phases (join window, live) move on their own.
 * Starts as the time of the first render, so use it only in components that mount in the browser after
 * client data loads (Next can't prerender "now").
 */
export function useNow(intervalMs = 30_000): Moment {
  const [now, setNow] = useState(() => demoNow());
  useEffect(() => {
    const timer = setInterval(() => setNow(demoNow()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
