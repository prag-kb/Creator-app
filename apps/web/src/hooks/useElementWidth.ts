"use client";

import { useCallback, useState } from "react";

/**
 * Tracks an element's content width (re-measures on resize).
 *   const [ref, width] = useElementWidth<HTMLDivElement>();
 *   <div ref={ref}>…</div>
 */
export function useElementWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0);

  const ref = useCallback((node: T | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}
