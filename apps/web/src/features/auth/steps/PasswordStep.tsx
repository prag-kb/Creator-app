"use client";

import { useState, type FormEvent } from "react";
import { PmButton } from "@/components/ui";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { PasswordField } from "../components/PasswordField";
import { authPrimaryButtonClass, authTextButtonClass } from "../styles";
import { loginFormSchema, type LoginFormValues } from "../zSchema";

type PasswordStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Goes to 3b-r1 (reset password request). */
  onForgotPassword?: () => void;
  /** Called with valid credentials. Becomes a useFetch(logIn) call in the API phase. */
  onLogIn?: (values: LoginFormValues) => void;
};

/** 3b — Continue with Email (Existing Account), ACC-001 default and Filled (Active). */
export function PasswordStep({
  email,
  onBack,
  onEdit,
  onForgotPassword,
  onLogIn,
}: PasswordStepProps) {
  const [password, setPassword] = useState("");
  const isValid = loginFormSchema.safeParse({ email, password }).success;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginFormSchema.safeParse({ email, password });
    if (parsed.success) onLogIn?.(parsed.data);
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
          onChange={setPassword}
          placeholder="Enter your password"
          autoComplete="current-password"
        />

        <div className="mt-2 flex justify-end">
          <PmButton variant="ghost" onPress={onForgotPassword} className={authTextButtonClass}>
            Forgot password?
          </PmButton>
        </div>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!isValid}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Log In
        </PmButton>
      </form>
    </div>
  );
}
