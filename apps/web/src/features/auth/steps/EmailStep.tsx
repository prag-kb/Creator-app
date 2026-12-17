"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmFieldError, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { DeviceMobile } from "@/components/icons";
import { useFetch } from "@/hooks/useFetch";
import { lookupAccount, type AccountLookup } from "../api/authApi";
import { AuthWelcomeHeader } from "../components/AuthWelcomeHeader";
import { SocialSignIn } from "../components/SocialSignIn";
import { authInputClass, authPrimaryButtonClass } from "../styles";
import { emailFormSchema, firstErrorMessage } from "../zSchema";

type EmailStepProps = {
  /** Prefills the field when the user comes back from a later step ("←" or "Edit"). */
  defaultEmail?: string;
  /** Called after the lookup: existing account -> 3b, new account -> 3c. */
  onAccountResolved: (account: AccountLookup) => void;
  /** Switches to the mobile-number version (3a-phone). */
  onUseMobile?: () => void;
};

/** 3a — Sign In or Sign Up (Creator), ACC-001. */
export function EmailStep({ defaultEmail = "", onAccountResolved, onUseMobile }: EmailStepProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const lookup = useFetch(lookupAccount);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookup.loading) return;

    const parsed = emailFormSchema.safeParse({ email });
    if (!parsed.success) {
      setError(firstErrorMessage(parsed.error));
      return;
    }
    setError(null);

    const result = await lookup.execute(parsed.data.email);
    if (result.ok) onAccountResolved(result.data);
  }

  return (
    <>
      <div className="px-6 pt-8 pb-6 sm:px-12 sm:pt-12 sm:pb-8">
        <AuthWelcomeHeader />

        <form noValidate onSubmit={handleSubmit} className="mt-4">
          <PmTextField
            name="email"
            type="email"
            value={email}
            onChange={(value) => {
              setEmail(value);
              setError(null);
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
            isPending={lookup.loading}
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
