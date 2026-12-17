"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmDescription } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { registerAccount } from "../api/authApi";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { PasswordField } from "../components/PasswordField";
import { authPrimaryButtonClass } from "../styles";
import { AUTH_MESSAGES, createAccountFormSchema, firstErrorMessage } from "../zSchema";

type CreatePasswordStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Account created: the app moves on to 3f. */
  onAccountCreated: (email: string) => void;
  /** True while 3f is loading: keeps "Create Account" in its loading state. */
  isFinishing?: boolean;
};

/**
 * 3c — Continue with Email (New Account), ACC-001 default and Filled (Active).
 * "Create Account" stays disabled until the password passes every rule. Once the user has
 * left the field with an invalid password, the hint turns into a red error (and clears as
 * soon as the password becomes valid).
 */
export function CreatePasswordStep({
  email,
  onBack,
  onEdit,
  onAccountCreated,
  isFinishing = false,
}: CreatePasswordStepProps) {
  const [password, setPassword] = useState("");
  const [hasLeftField, setHasLeftField] = useState(false);
  const register = useFetch(registerAccount);

  const parsed = createAccountFormSchema.safeParse({ email, password });
  const error =
    !parsed.success && hasLeftField && password !== "" ? firstErrorMessage(parsed.error) : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (register.loading || !parsed.success) return;
    const result = await register.execute(parsed.data);
    if (result.ok) onAccountCreated(result.data.email);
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
          onBlur={() => setHasLeftField(true)}
          placeholder="Create a password"
          autoComplete="new-password"
          error={error}
        >
          {/* The hint and the error are the same Figma sentence: show one, never both. */}
          {error === null && (
            <PmDescription className="mt-2 text-xs leading-4 text-text-secondary">
              {AUTH_MESSAGES.passwordHint}
            </PmDescription>
          )}
        </PasswordField>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!parsed.success}
          isPending={register.loading || isFinishing}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Create Account
        </PmButton>
      </form>
    </div>
  );
}
