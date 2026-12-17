"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Counts down once per second from `seconds` to 0.
 *   const { remaining, isDone, restart, label } = useCountdown(30); // label: "00:30"
 */
export function useCountdown(seconds: number) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  const restart = useCallback(() => setRemaining(seconds), [seconds]);

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

  return { remaining, isDone: remaining <= 0, restart, label: `${minutes}:${secs}` };
}
