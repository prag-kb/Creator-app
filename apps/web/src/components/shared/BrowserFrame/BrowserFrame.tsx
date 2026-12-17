"use client";

import type { ReactNode } from "react";
import { useElementSize } from "@/hooks/useElementSize";

export type BrowserFrameProps = {
  /** Shown in the address bar, e.g. "creators.app/aanya". */
  url: string;
  /** The page inside, laid out at this width and scaled down to fit the frame. */
  children: ReactNode;
  /** Width the page is designed at. Default 1280 (desktop). */
  contentWidth?: number;
  /** Classes for the outer frame (size, radius, shadow). Give it a height. */
  className?: string;
};

/**
 * Reusable "browser window" preview: a grey bar with three dots and an address pill, and below
 * it a full-width page scaled down to the frame's width. The page scrolls inside the frame.
 */
export function BrowserFrame({ url, children, contentWidth = 1280, className = "" }: BrowserFrameProps) {
  const [viewportRef, viewport] = useElementSize<HTMLDivElement>();
  const [contentRef, content] = useElementSize<HTMLDivElement>();
  const scale = viewport.width > 0 ? viewport.width / contentWidth : 0;

  return (
    <div className={`flex flex-col overflow-hidden rounded-xl border border-border-default bg-white ${className}`}>
      <div className="flex h-11 shrink-0 items-center gap-4 bg-surface-chip px-3" aria-hidden="true">
        <div className="flex gap-2">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-[7px] rounded-full bg-[#c9c7c2]" />
          ))}
        </div>
        <span className="truncate rounded-full bg-white px-3 py-1 text-[13px] leading-[18px] text-text-secondary">
          {url}
        </span>
      </div>

      <div ref={viewportRef} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {/* Reserve the scaled height so the scrollbar matches what is visible. */}
        <div style={{ height: content.height * scale }}>
          <div
            ref={contentRef}
            style={{
              width: contentWidth,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              visibility: scale > 0 ? "visible" : "hidden",
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
