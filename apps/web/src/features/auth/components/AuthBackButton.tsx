"use client";

import { PmButton } from "@/components/ui";
import { ArrowLeft } from "@/components/icons";

/** The "←" at the top-left of every step after 3a. */
export function AuthBackButton({ onBack }: { onBack: () => void }) {
  return (
    <PmButton
      isIconOnly
      variant="ghost"
      aria-label="Back"
      onPress={onBack}
      className="size-6 min-w-0 rounded-md text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:size-6"
    >
      <ArrowLeft />
    </PmButton>
  );
}
