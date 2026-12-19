"use client";

import { useEffect, useState } from "react";
import moment, { type Moment } from "moment";

export function useNow(intervalMs = 30_000): Moment {
  const [now, setNow] = useState(() => moment());
  useEffect(() => {
    const timer = setInterval(() => setNow(moment()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
