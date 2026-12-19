import type { ReactNode } from "react";
import { Warning } from "@/components/icons";

export type ErrorTextProps = {
  children: ReactNode;
  className?: string;
  announce?: boolean;
};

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
