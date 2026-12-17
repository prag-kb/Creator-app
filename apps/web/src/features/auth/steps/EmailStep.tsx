"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmFieldError, PmInput, PmLabel, PmModal, PmTextField } from "@/components/ui";
import { DeviceMobile } from "@/components/icons";
import { AuthLogo } from "../components/AuthLogo";
import { SocialSignIn } from "../components/SocialSignIn";
import { emailSchema } from "../schemas";
import { authInputClass, authPrimaryButtonClass } from "../styles";

type EmailStepProps = {
  /** Prefills the field when the user comes back from a later step ("←" or "Edit"). */
  defaultEmail?: string;
  /** Called with a valid email. Decides between 3b (existing account) and 3c (new account). */
  onContinue?: (email: string) => void | Promise<void>;
  /** Switches to the mobile-number version (3a-phone). */
  onUseMobile?: () => void;
};

/** 3a — Sign In or Sign Up (Creator), ACC-001. */
export function EmailStep({ defaultEmail = "", onContinue, onUseMobile }: EmailStepProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const result = emailSchema.safeParse(email.trim());
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    setIsPending(true);
    try {
      await onContinue?.(result.data);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <>
      <div className="px-6 pt-8 pb-6 sm:px-12 sm:pt-12 sm:pb-8">
        <header className="flex flex-col items-center text-center">
          <AuthLogo />
          <PmModal.Heading className="mt-6 text-xl leading-7 font-semibold text-text-primary">
            Welcome to Creators.app
          </PmModal.Heading>
          <p className="mt-1 text-sm leading-6 text-text-secondary">
            Please sign in or sign up below.
          </p>
        </header>

        <form noValidate onSubmit={handleSubmit} className="mt-4">
          <PmTextField
            name="email"
            type="email"
            value={email}
            onChange={(value) => {
              setEmail(value);
              if (error) setError(null);
            }}
            isInvalid={error !== null}
            validationBehavior="aria"
            className="flex flex-col gap-0"
          >
            <div className="flex h-10 items-center justify-between gap-4">
              <PmLabel className="text-sm font-medium text-text-primary">Email</PmLabel>
              <PmButton
                variant="ghost"
                onPress={onUseMobile}
                className="h-auto gap-1.5 px-0 text-sm font-medium text-text-secondary [--button-bg-hover:transparent] hover:text-text-primary md:h-auto"
              >
                <DeviceMobile />
                Use Mobile Number
              </PmButton>
            </div>
            <PmInput
              autoFocus
              autoComplete="email"
              placeholder="you@email.com"
              className={`mt-4 ${authInputClass}`}
            />
            <PmFieldError className="mt-2 text-sm">{error}</PmFieldError>
          </PmTextField>

          <PmButton
            type="submit"
            fullWidth
            isDisabled={email.trim() === ""}
            isPending={isPending}
            className={`mt-6 ${authPrimaryButtonClass}`}
          >
            Continue with Email
          </PmButton>
        </form>
      </div>

      <div className="border-t border-border-default px-6 pt-6 pb-8 sm:px-12 sm:pt-8 sm:pb-[52px]">
        <SocialSignIn />
      </div>
    </>
  );
}
