import type { ReactNode } from "react";
import { Warning } from "@/components/icons";

export type ErrorTextProps = {
  children: ReactNode;
  /** Classes for the line (margin, alignment). */
  className?: string;
  /**
   * Set when the message is standalone (not inside a PmFieldError), so screen readers
   * announce it as it appears. PmFieldError already wires its message to the field.
   */
  announce?: boolean;
};

/** Figma's error line: "⚠" icon + 12px Text/Error. Use inside PmFieldError or on its own. */
export function ErrorText({ children, className = "", announce = false }: ErrorTextProps) {
  return (
    <span
      role={announce ? "alert" : undefined}
      className={`flex items-center gap-1.5 text-xs leading-4 text-text-error ${className}`}
    >
      <Warning className="size-3.5 shrink-0" />
      {children}
    </span>
  );
}
