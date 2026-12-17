"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmDescription } from "@/components/ui";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { PasswordField } from "../components/PasswordField";
import { authPrimaryButtonClass } from "../styles";
import { AUTH_MESSAGES, createAccountFormSchema, type CreateAccountFormValues } from "../zSchema";

type CreatePasswordStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Called with valid values. Becomes a useFetch(register) call in the API phase. */
  onCreateAccount?: (values: CreateAccountFormValues) => void;
};

/**
 * 3c — Continue with Email (New Account), ACC-001 default and Filled (Active).
 * "Create Account" stays disabled until the password passes every rule in the hint.
 */
export function CreatePasswordStep({
  email,
  onBack,
  onEdit,
  onCreateAccount,
}: CreatePasswordStepProps) {
  const [password, setPassword] = useState("");
  const isValid = createAccountFormSchema.safeParse({ email, password }).success;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createAccountFormSchema.safeParse({ email, password });
    if (parsed.success) onCreateAccount?.(parsed.data);
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthStepIntro
        email={email}
        title="Create a password"
        subtitle="You're creating a new Creators.app account."
        onBack={onBack}
        onEdit={onEdit}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-8">
        <PasswordField
          value={password}
          onChange={setPassword}
          placeholder="Create a password"
          autoComplete="new-password"
        >
          <PmDescription className="mt-2 text-xs leading-4 text-text-secondary">
            {AUTH_MESSAGES.passwordHint}
          </PmDescription>
        </PasswordField>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!isValid}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Create Account
        </PmButton>
      </form>
    </div>
  );
}
