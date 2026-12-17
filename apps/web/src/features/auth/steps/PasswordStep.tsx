"use client";

import { useState, type FormEvent } from "react";
import { PmButton } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { logIn } from "../api/authApi";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { PasswordField } from "../components/PasswordField";
import { authPrimaryButtonClass, authTextButtonClass } from "../styles";
import { AUTH_MESSAGES, loginFormSchema } from "../zSchema";

type PasswordStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Goes to 3b-r1 (reset password request). */
  onForgotPassword: () => void;
  /** Logged in: the app moves on to 3f. */
  onLoggedIn: () => void;
  /** True while 3f is loading: keeps "Log In" in its loading state. */
  isFinishing?: boolean;
};

/**
 * 3b — Continue with Email (Existing Account), ACC-001 default and Filled (Active).
 * No password rules on login: a wrong password only shows "Incorrect password…".
 */
export function PasswordStep({
  email,
  onBack,
  onEdit,
  onForgotPassword,
  onLoggedIn,
  isFinishing = false,
}: PasswordStepProps) {
  const [password, setPassword] = useState("");
  const login = useFetch(logIn);
  const parsed = loginFormSchema.safeParse({ email, password });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (login.loading || !parsed.success) return;
    const result = await login.execute(parsed.data);
    if (result.ok) onLoggedIn();
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthStepIntro
        email={email}
        title="Enter your password"
        subtitle="Welcome back! Enter your password to continue."
        onBack={onBack}
        onEdit={onEdit}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-8">
        <PasswordField
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (login.error) login.reset();
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={login.error ? AUTH_MESSAGES.incorrectPassword : null}
        />

        <div className="mt-2 flex justify-end">
          <PmButton variant="ghost" onPress={onForgotPassword} className={authTextButtonClass}>
            Forgot password?
          </PmButton>
        </div>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!parsed.success}
          isPending={login.loading || isFinishing}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Log In
        </PmButton>
      </form>
    </div>
  );
}
