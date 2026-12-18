"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmFieldError, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { AppleLogo, DeviceMobile, Envelope, GoogleLogo } from "@/components/icons";
import { ErrorText } from "@/components/shared/ErrorText";
import { useFetch } from "@/hooks/useFetch";
import { lookupAccount, sendOtp, type AccountLookup } from "@/api/authApi";
import { AuthCardHeader } from "../components/AuthCardHeader";
import { authInputClass, authPrimaryButtonClass } from "@/styles/auth";
import { PHONE_MAX_LENGTH, emailFormSchema, firstErrorMessage, phoneFormSchema } from "@/schemas/auth";

/** Everything that differs between 3a (email) and 3a-phone. */
const METHODS = {
  email: {
    label: "Email",
    switchLabel: "Use Mobile Number",
    SwitchIcon: DeviceMobile,
    inputType: "email",
    inputMode: "email",
    autoComplete: "email",
    placeholder: "you@email.com",
    maxLength: undefined,
    submitLabel: "Continue with Email",
  },
  phone: {
    label: "Mobile number",
    switchLabel: "Use Email",
    SwitchIcon: Envelope,
    inputType: "tel",
    inputMode: "tel",
    autoComplete: "tel",
    placeholder: "+91 00000 00000",
    maxLength: PHONE_MAX_LENGTH,
    submitLabel: "Send Code",
  },
} as const;

const socialButtonClass =
  "h-10 w-full gap-2.5 rounded-[10px] border border-border-default text-sm font-semibold md:h-10 " +
  // Figma Button "Secondary": Action/Secondary, hover Action/SecondaryHover, pressed Action/SecondaryPressed.
  "[--button-bg:var(--color-action-secondary)] [--button-bg-hover:var(--color-action-secondary-hover)] [--button-bg-pressed:var(--color-action-secondary-pressed)] [--button-fg:var(--color-text-primary)]";

/** Phone field: keeps only digits and one leading "+", capped at 13 characters ("+919876543210"). */
function cleanPhoneInput(value: string) {
  const digitsAndPlus = value.replace(/[^\d+]/g, "");
  const leadingPlus = digitsAndPlus.startsWith("+") ? "+" : "";
  return (leadingPlus + digitsAndPlus.replace(/\+/g, "")).slice(0, PHONE_MAX_LENGTH);
}

type CommonProps = {
  /** Prefills the field when the user comes back from a later step. */
  defaultValue?: string;
  /** "Use Mobile Number" / "Use Email". */
  onSwitchMethod: () => void;
};

export type SignInStepProps = CommonProps &
  (
    | {
        method: "email";
        /** After the lookup: existing account -> 3b, new account -> 3c. */
        onAccountResolved: (account: AccountLookup) => void;
      }
    | {
        method: "phone";
        /** Code sent -> 3e. `display` is Figma's format ("+91 98765 43210"), `raw` is what was typed. */
        onCodeSent: (phone: { raw: string; display: string }) => void;
      }
  );

/**
 * 3a — Sign In or Sign Up (Creator), ACC-001 when method="email".
 * 3a — Sign In or Sign Up via Phone (Creator), ACC-001a when method="phone".
 *
 * email: "Continue with Email" enables once something is typed; an invalid email shows
 *        Figma's error on submit. Google / Apple sit below a divider.
 * phone: "Send Code" enables once the number is valid; no Google / Apple section (as in Figma).
 */
export function SignInStep(props: SignInStepProps) {
  const { method, defaultValue = "", onSwitchMethod } = props;
  const config = METHODS[method];

  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const lookup = useFetch(lookupAccount);
  const send = useFetch(sendOtp);

  const isPending = method === "email" ? lookup.loading : send.loading;
  const canSubmit =
    method === "email" ? value.trim() !== "" : phoneFormSchema.safeParse({ phone: value }).success;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    if (props.method === "email") {
      const parsed = emailFormSchema.safeParse({ email: value });
      if (!parsed.success) {
        setError(firstErrorMessage(parsed.error));
        return;
      }
      const result = await lookup.execute(parsed.data.email);
      if (result.ok) props.onAccountResolved(result.data);
      return;
    }

    const parsed = phoneFormSchema.safeParse({ phone: value });
    if (!parsed.success) return;
    const result = await send.execute(parsed.data.phone);
    if (result.ok) props.onCodeSent({ raw: value, display: result.data.target });
  }

  return (
    <>
      <div className="px-6 pt-8 pb-6 sm:px-12 sm:pt-12 sm:pb-8">
        <AuthCardHeader variant="welcome" />

        <form noValidate onSubmit={handleSubmit} className="mt-4">
          <PmTextField
            name={method}
            type={config.inputType}
            value={value}
            onChange={(next) => {
              setValue(method === "phone" ? cleanPhoneInput(next) : next);
              setError(null);
            }}
            isInvalid={error !== null}
            validationBehavior="aria"
            className="flex flex-col gap-0"
          >
            <div className="flex h-10 items-center justify-between gap-4">
              <PmLabel className="text-sm font-medium text-text-primary">{config.label}</PmLabel>
              <PmButton
                variant="ghost"
                onPress={onSwitchMethod}
                className="h-auto gap-1.5 px-0 text-sm font-medium text-text-secondary [--button-bg-hover:transparent] hover:text-text-primary md:h-auto"
              >
                <config.SwitchIcon />
                {config.switchLabel}
              </PmButton>
            </div>
            <PmInput
              autoFocus
              inputMode={config.inputMode}
              autoComplete={config.autoComplete}
              maxLength={config.maxLength}
              placeholder={config.placeholder}
              className={`mt-4 ${authInputClass}`}
            />
            <PmFieldError className="mt-2">{error && <ErrorText>{error}</ErrorText>}</PmFieldError>
          </PmTextField>

          <PmButton
            type="submit"
            fullWidth
            isDisabled={!canSubmit}
            isPending={isPending}
            className={`mt-6 ${authPrimaryButtonClass}`}
          >
            {config.submitLabel}
          </PmButton>
        </form>
      </div>

      {method === "email" && (
        // Google / Apple: mocked until real OAuth is wired up.
        <div className="flex flex-col gap-3 border-t border-border-default px-6 pt-6 pb-8 sm:px-12 sm:pt-8 sm:pb-[52px]">
          <PmButton variant="outline" className={socialButtonClass}>
            <GoogleLogo />
            Sign in with Google
          </PmButton>
          <PmButton variant="outline" className={socialButtonClass}>
            <AppleLogo />
            Sign in with Apple
          </PmButton>
        </div>
      )}
    </>
  );
}
