"use client";

import { PmButton, PmModal } from "@/components/ui";
import { ArrowLeft } from "@/components/icons";
import { EmailChip } from "./EmailChip";

type AuthStepIntroProps = {
  email: string;
  title: string;
  subtitle: string;
  /** "←" and "Edit" both go back to 3a with the email kept. */
  onBack: () => void;
};

/** Top of the steps after 3a (3b, 3c…): back arrow, email strip with Edit, left-aligned title + subtitle. */
export function AuthStepIntro({ email, title, subtitle, onBack }: AuthStepIntroProps) {
  return (
    <>
      <PmButton
        isIconOnly
        variant="ghost"
        aria-label="Back"
        onPress={onBack}
        className="size-6 min-w-0 rounded-md text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:size-6"
      >
        <ArrowLeft />
      </PmButton>

      <EmailChip email={email} onEdit={onBack} className="mt-6" />

      <PmModal.Heading className="mt-6 text-base leading-6 font-semibold text-text-primary">
        {title}
      </PmModal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">{subtitle}</p>
    </>
  );
}
