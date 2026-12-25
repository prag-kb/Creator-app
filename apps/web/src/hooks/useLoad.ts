"use client";

import { useCallback, useEffect, useState } from "react";

// Loads data when the component first shows. Keep the loader outside the component,
// because a new function on every render would load again and again.
export function useLoad<Data>(loader: () => Promise<Data>) {
  const [data, setData] = useState<Data | null>(null);

  // If loading fails, keep showing the data we already have.
  const reload = useCallback(() => loader().then(setData).catch(() => {}), [loader]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, reload };
}
