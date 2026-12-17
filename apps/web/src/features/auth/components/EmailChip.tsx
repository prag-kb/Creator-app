"use client";

import { PmButton } from "@/components/ui";
import { authTextButtonClass } from "../styles";

type EmailChipProps = {
  email: string;
  onEdit: () => void;
  className?: string;
};

/** Grey strip showing the email being signed in with, plus "Edit" to go back and change it. */
export function EmailChip({ email, onEdit, className = "" }: EmailChipProps) {
  return (
    <div
      className={`flex h-14 items-center justify-between gap-4 rounded-[10px] bg-surface-chip px-4 ${className}`}
    >
      <span className="min-w-0 truncate text-sm text-text-primary">{email}</span>
      <PmButton variant="ghost" onPress={onEdit} aria-label={`Edit email ${email}`} className={authTextButtonClass}>
        Edit
      </PmButton>
    </div>
  );
}
