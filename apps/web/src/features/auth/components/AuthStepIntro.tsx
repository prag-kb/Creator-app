"use client";

import { PmModal } from "@/components/ui";
import { AuthBackButton } from "./AuthBackButton";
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

/** Top of the email steps after 3a (3b, 3c, 3b-r1, 3b-r2): back arrow, email strip with Edit, left-aligned title + subtitle. */
export function AuthStepIntro({ email, title, subtitle, onBack, onEdit }: AuthStepIntroProps) {
  return (
    <>
      <AuthBackButton onBack={onBack} />
      <EmailChip email={email} onEdit={onEdit} className="mt-6" />
      <PmModal.Heading className="mt-6 text-base leading-6 font-semibold text-text-primary">
        {title}
      </PmModal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">{subtitle}</p>
    </>
  );
}
