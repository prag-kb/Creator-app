"use client";

import { PmButton, PmModal } from "@/components/ui";
import { ArrowLeft } from "@/components/icons";
import { authTextButtonClass } from "@/styles/auth";

export type AuthCardHeaderProps =
  /** 3a / 3a-phone: logo placeholder, "Welcome to Creators.app", subtitle — centred. */
  | { variant: "welcome" }
  /** Every later step: "←", optional email strip with "Edit", then a left-aligned title + subtitle. */
  | {
      variant: "step";
      title: string;
      subtitle: string;
      onBack: () => void;
      /** Shown on the email steps (3b, 3c, 3b-r1, 3b-r2); not on 3e. */
      emailChip?: { email: string; onEdit: () => void };
    };

/** Top of the auth card, for every step. */
export function AuthCardHeader(props: AuthCardHeaderProps) {
  if (props.variant === "welcome") {
    return (
      <header className="flex flex-col items-center text-center">
        {/* 72×72 logo slot: Figma's empty-image checkerboard until the creator uploads a logo. */}
        <div
          role="img"
          aria-label="Logo placeholder"
          className="size-[72px] shrink-0 rounded-full border border-border-default bg-[conic-gradient(#ececef_25%,#ffffff_0_50%,#ececef_0_75%,#ffffff_0)] bg-size-[12px_12px]"
        />
        <PmModal.Heading className="mt-6 text-xl leading-7 font-semibold text-text-primary">
          Welcome to Creators.app
        </PmModal.Heading>
        <p className="mt-1 text-sm leading-6 text-text-secondary">Please sign in or sign up below.</p>
      </header>
    );
  }

  const { title, subtitle, onBack, emailChip } = props;
  return (
    <header>
      <PmButton
        isIconOnly
        variant="ghost"
        aria-label="Back"
        onPress={onBack}
        className="size-6 min-w-0 rounded-md text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:size-6"
      >
        <ArrowLeft />
      </PmButton>

      {emailChip && (
        <div className="mt-6 flex h-14 items-center justify-between gap-4 rounded-[10px] bg-surface-chip px-4">
          <span className="min-w-0 truncate text-sm text-text-primary">{emailChip.email}</span>
          <PmButton
            variant="ghost"
            onPress={emailChip.onEdit}
            aria-label={`Edit email ${emailChip.email}`}
            className={authTextButtonClass}
          >
            Edit
          </PmButton>
        </div>
      )}

      <PmModal.Heading className="mt-6 text-base leading-6 font-semibold text-text-primary">
        {title}
      </PmModal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">{subtitle}</p>
    </header>
  );
}
