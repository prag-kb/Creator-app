"use client";

import { useCallback, useState } from "react";

export type ElementSize = { width: number; height: number };

/**
 * Tracks an element's content size (re-measures on resize).
 *   const [ref, { width, height }] = useElementSize<HTMLDivElement>();
 *   <div ref={ref}>…</div>
 */
export function useElementSize<T extends HTMLElement>() {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

  const ref = useCallback((node: T | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, size] as const;
}
