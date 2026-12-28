"use client";

import { useCallback, useEffect, useState } from "react";
import { onCalendarChange } from "@/lib/calendarChanged";
import { errorMessage } from "@/lib/errorMessage";

// Loads data when the component first shows, and again when the agent changed the calendar. Keep the loader outside the component,
// because a new function on every render would load again and again.
export function useLoad<Data>(loader: () => Promise<Data>) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  // If loading fails, keep the data we already have.
  const reload = useCallback(
    () =>
      loader()
        .then((latest) => {
          setData(latest);
          setError("");
        })
        .catch((err) => setError(errorMessage(err))),
    [loader],
  );

  useEffect(() => {
    void reload();
    return onCalendarChange(() => void reload());
  }, [reload]);

  return { data, setData, error, reload };
}
