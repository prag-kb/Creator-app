"use client";

import { PmButton, PmModal } from "@/components/ui";
import { ArrowLeft } from "@/components/icons";
import { EmailChip } from "./EmailChip";

type AuthStepIntroProps = {
  email: string;
  title: string;
  subtitle: string;
  /** "←": back to the previous screen. */
  onBack: () => void;
  /** "Edit" on the email strip: back to 3a to change the email. */
  onEdit: () => void;
};

/** Top of every step after 3a (3b, 3c, 3b-r1, 3b-r2): back arrow, email strip with Edit, left-aligned title + subtitle. */
export function AuthStepIntro({ email, title, subtitle, onBack, onEdit }: AuthStepIntroProps) {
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

      <EmailChip email={email} onEdit={onEdit} className="mt-6" />

      <PmModal.Heading className="mt-6 text-base leading-6 font-semibold text-text-primary">
        {title}
      </PmModal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">{subtitle}</p>
    </>
  );
}
