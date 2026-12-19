"use client";

import { useEffect, useState } from "react";
import moment, { type Moment } from "moment";

/**
 * The current time, re-rendering every `intervalMs` (default 30s), so countdowns ("Starts in 8 min") and
 * call phases (join window, live) move on their own. Starts as the time of the first render, so use it
 * only in components that mount in the browser after client data loads (Next can't prerender "now").
 */
export function useNow(intervalMs = 30_000): Moment {
  const [now, setNow] = useState(() => moment());
  useEffect(() => {
    const timer = setInterval(() => setNow(moment()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
