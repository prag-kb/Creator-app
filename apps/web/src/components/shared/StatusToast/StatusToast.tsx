"use client";

import { useEffect, useRef } from "react";
import { PmButton } from "@/components/ui";
import { Check } from "@/components/icons";

export type StatusToastProps = {
  /** "Availability saved · Your booked calls stay as they are" */
  message: string;
  /** Hides it: called after `durationMs` (Figma gives no timing). */
  onClose: () => void;
  durationMs?: number;
  /** Optional action on the right ("Undo"). */
  actionLabel?: string;
  onAction?: () => void;
  isActionPending?: boolean;
  /** Fill colour class: Figma uses #2e9260 (C40b) and #1a9e58 (C32). */
  colorClass?: string;
};

/**
 * Figma's green confirmation nudge (C32 after decline, C40b availability saved): ✓ + 13px white
 * text, radius 12, as wide as its text (C40b 382, C32 370), centred 32px above the bottom; it disappears on its own.
 */
export function StatusToast({
  message,
  onClose,
  durationMs = 6_000,
  actionLabel,
  onAction,
  isActionPending = false,
  colorClass = "bg-[#2e9260]",
}: StatusToastProps) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    const timer = setTimeout(() => onCloseRef.current(), durationMs);
    return () => clearTimeout(timer);
  }, [message, durationMs]);

  return (
    <div
      role="status"
      className={`fixed bottom-8 left-1/2 z-50 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-3 text-white shadow-[0_8px_24px_rgb(0_0_0/0.25)] ${colorClass}`}
    >
      <Check className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 text-[13px] leading-[17px] font-medium">{message}</span>
      {actionLabel && (
        <PmButton
          isPending={isActionPending}
          onPress={onAction}
          className="h-auto min-w-0 shrink-0 px-0 text-[13px] leading-[17px] font-bold md:h-auto [--button-bg:transparent] [--button-bg-hover:transparent] [--button-fg:var(--color-text-inverse)] underline"
        >
          {actionLabel}
        </PmButton>
      )}
    </div>
  );
}
