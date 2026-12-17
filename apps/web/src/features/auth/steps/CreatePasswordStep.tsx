"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmDescription } from "@/components/ui";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { PasswordField } from "../components/PasswordField";
import { PASSWORD_HINT, newPasswordSchema } from "../schemas";
import { authPrimaryButtonClass } from "../styles";

type CreatePasswordStepProps = {
  email: string;
  onBack: () => void;
  /** Called with a valid password. Wired to POST /api/auth/register in the API phase. */
  onCreateAccount?: (password: string) => void;
};

/** 3c — Continue with Email (New Account), ACC-001 default and Filled (Active). */
export function CreatePasswordStep({ email, onBack, onCreateAccount }: CreatePasswordStepProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = newPasswordSchema.safeParse(password);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? PASSWORD_HINT);
      return;
    }
    setError(null);
    onCreateAccount?.(result.data);
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthStepIntro
        email={email}
        title="Create a password"
        subtitle="You're creating a new Creators.app account."
        onBack={onBack}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-8">
        <PasswordField
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (error) setError(null);
          }}
          placeholder="Create a password"
          autoComplete="new-password"
          error={error}
        >
          {/* Figma shows one hint line, not a checklist. While invalid, the error below repeats it in red. */}
          {error === null && (
            <PmDescription className="mt-2 text-xs leading-4 text-text-secondary">
              {PASSWORD_HINT}
            </PmDescription>
          )}
        </PasswordField>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={password === ""}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Create Account
        </PmButton>
      </form>
    </div>
  );
}
