"use client";

import Image from "next/image";
import { Button, Modal } from "@/components/ui";
import { ArrowLeft } from "@/components/icons";
import { APP_NAME } from "@/lib/brand";
import { authTextButtonClass } from "@/styles/auth";

export type AuthCardHeaderProps =
  | { variant: "welcome" }
  | {
      variant: "step";
      title: string;
      subtitle: string;
      onBack: () => void;
      emailChip?: { email: string; onEdit: () => void };
    };

export function AuthCardHeader(props: AuthCardHeaderProps) {
  if (props.variant === "welcome") {
    return (
      <header className="flex flex-col items-center text-center">
        <Image src="/logo.svg" alt="" width={72} height={72} />
        <Modal.Heading className="mt-6 text-xl leading-7 font-semibold text-text-primary">
          Welcome to {APP_NAME}
        </Modal.Heading>
        <p className="mt-1 text-sm leading-6 text-text-secondary">Please sign in or sign up below.</p>
      </header>
    );
  }

  const { title, subtitle, onBack, emailChip } = props;
  return (
    <header>
      <Button
        isIconOnly
        variant="ghost"
        aria-label="Back"
        onPress={onBack}
        className="size-6 min-w-0 rounded-md text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:size-6"
      >
        <ArrowLeft />
      </Button>

      {emailChip && (
        <div className="mt-6 flex h-14 items-center justify-between gap-4 rounded-[10px] bg-surface-chip px-4">
          <span className="min-w-0 truncate text-sm text-text-primary">{emailChip.email}</span>
          <Button
            variant="ghost"
            onPress={emailChip.onEdit}
            aria-label={`Edit email ${emailChip.email}`}
            className={authTextButtonClass}
          >
            Edit
          </Button>
        </div>
      )}

      <Modal.Heading className="mt-6 text-base leading-6 font-semibold text-text-primary">
        {title}
      </Modal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">{subtitle}</p>
    </header>
  );
}
