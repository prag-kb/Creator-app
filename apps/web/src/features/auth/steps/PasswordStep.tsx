"use client";

import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { PmButton, PmDescription } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { logIn, registerAccount } from "@/api/authApi";
import { AuthCardHeader } from "../components/AuthCardHeader";
import { PasswordField } from "../components/PasswordField";
import { authPrimaryButtonClass, authTextButtonClass } from "@/styles/auth";
import {
  AUTH_MESSAGES,
  createAccountFormSchema,
  firstErrorMessage,
  loginFormSchema,
} from "@/schemas/auth";

type Credentials = { email: string; password: string };

/** Everything that differs between 3b (log in) and 3c (create account). */
const MODES = {
  login: {
    title: "Enter your password",
    subtitle: "Welcome back! Enter your password to continue.",
    placeholder: "Enter your password",
    autoComplete: "current-password",
    submitLabel: "Log In",
    /** Only "not empty": no password rules on login. */
    schema: loginFormSchema as z.ZodType<Credentials>,
    submit: logIn,
  },
  create: {
    title: "Create a password",
    subtitle: "You're creating a new Creators.app account.",
    placeholder: "Create a password",
    autoComplete: "new-password",
    submitLabel: "Create Account",
    /** 8–16 characters with a letter, a number and a symbol. */
    schema: createAccountFormSchema as z.ZodType<Credentials>,
    submit: registerAccount,
  },
} as const;

type CommonProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Logged in / account created: the app moves on to 3f. */
  onSuccess: () => void;
  /** True while 3f is loading: keeps the submit button in its loading state. */
  isFinishing?: boolean;
};

export type PasswordStepProps = CommonProps &
  (
    | { mode: "login"; /** "Forgot password?" -> 3b-r1. */ onForgotPassword: () => void }
    | { mode: "create"; onForgotPassword?: never }
  );

/**
 * 3b — Continue with Email (Existing Account) when mode="login".
 * 3c — Continue with Email (New Account) when mode="create".
 *
 * login: submit enables once the field isn't empty; a wrong password shows
 *        "Incorrect password. Try again or reset it."; "Forgot password?" sits under the field.
 * create: submit enables once every password rule passes; after the user leaves the field
 *         with an invalid password, the hint turns into a red error.
 */
export function PasswordStep(props: PasswordStepProps) {
  const { mode, email, onBack, onEdit, onSuccess, isFinishing = false } = props;
  const config = MODES[mode];

  const [password, setPassword] = useState("");
  const [hasLeftField, setHasLeftField] = useState(false);
  const submit = useFetch(config.submit);

  const parsed = config.schema.safeParse({ email, password });

  const error =
    mode === "login"
      ? submit.error
        ? AUTH_MESSAGES.incorrectPassword
        : null
      : !parsed.success && hasLeftField && password !== ""
        ? firstErrorMessage(parsed.error)
        : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submit.loading || !parsed.success) return;
    const result = await submit.execute(parsed.data);
    if (result.ok) onSuccess();
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthCardHeader
        variant="step"
        title={config.title}
        subtitle={config.subtitle}
        onBack={onBack}
        emailChip={{ email, onEdit }}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-8">
        <PasswordField
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (submit.error) submit.reset();
          }}
          onBlur={() => setHasLeftField(true)}
          placeholder={config.placeholder}
          autoComplete={config.autoComplete}
          error={error}
        >
          {/* 3c: the hint and its error are the same Figma sentence; show one, never both. */}
          {mode === "create" && error === null && (
            <PmDescription className="mt-2 text-xs leading-4 text-text-secondary">
              {AUTH_MESSAGES.passwordHint}
            </PmDescription>
          )}
        </PasswordField>

        {props.mode === "login" && (
          <div className="mt-2 flex justify-end">
            <PmButton variant="ghost" onPress={props.onForgotPassword} className={authTextButtonClass}>
              Forgot password?
            </PmButton>
          </div>
        )}

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!parsed.success}
          isPending={submit.loading || isFinishing}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          {config.submitLabel}
        </PmButton>
      </form>
    </div>
  );
}
