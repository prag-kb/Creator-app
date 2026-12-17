"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { Envelope } from "@/components/icons";
import { useFetch } from "@/hooks/useFetch";
import { sendOtp } from "../api/authApi";
import { AuthWelcomeHeader } from "../components/AuthWelcomeHeader";
import { authInputClass, authPrimaryButtonClass } from "../styles";
import { PHONE_MAX_LENGTH, phoneFormSchema } from "../zSchema";

/** Keeps only digits and one leading "+", capped at 13 characters ("+919876543210"). */
function cleanPhoneInput(value: string) {
  const digitsAndPlus = value.replace(/[^\d+]/g, "");
  const leadingPlus = digitsAndPlus.startsWith("+") ? "+" : "";
  return (leadingPlus + digitsAndPlus.replace(/\+/g, "")).slice(0, PHONE_MAX_LENGTH);
}

type PhoneStepProps = {
  /** Prefills the field when the user comes back from 3e (raw input, e.g. "+919876543210"). */
  defaultPhone?: string;
  /** Code sent: go to 3e. `display` is Figma's format ("+91 98765 43210"), `raw` is what was typed. */
  onCodeSent: (phone: { raw: string; display: string }) => void;
  /** "Use Email": back to 3a. */
  onUseEmail: () => void;
};

/**
 * 3a — Sign In or Sign Up via Phone (Creator), ACC-001a default and Filled (Active).
 * Unlike the email version, Figma has no Google / Apple section here.
 * "Send Code" enables once the number is valid.
 */
export function PhoneStep({ defaultPhone = "", onCodeSent, onUseEmail }: PhoneStepProps) {
  const [phone, setPhone] = useState(defaultPhone);
  const send = useFetch(sendOtp);
  const parsed = phoneFormSchema.safeParse({ phone });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed.success || send.loading) return;
    const result = await send.execute(parsed.data.phone);
    if (result.ok) onCodeSent({ raw: phone, display: result.data.target });
  }

  return (
    <div className="px-6 pt-8 pb-6 sm:px-12 sm:pt-12 sm:pb-8">
      <AuthWelcomeHeader />

      <form noValidate onSubmit={handleSubmit} className="mt-4">
        <PmTextField
          name="phone"
          type="tel"
          value={phone}
          onChange={(value) => setPhone(cleanPhoneInput(value))}
          validationBehavior="aria"
          className="flex flex-col gap-0"
        >
          <div className="flex h-10 items-center justify-between gap-4">
            <PmLabel className="text-sm font-medium text-text-primary">Mobile number</PmLabel>
            <PmButton
              variant="ghost"
              onPress={onUseEmail}
              className="h-auto gap-1.5 px-0 text-sm font-medium text-text-secondary [--button-bg-hover:transparent] hover:text-text-primary md:h-auto"
            >
              <Envelope />
              Use Email
            </PmButton>
          </div>
          <PmInput
            autoFocus
            inputMode="tel"
            autoComplete="tel"
            maxLength={PHONE_MAX_LENGTH}
            placeholder="+91 00000 00000"
            className={`mt-4 ${authInputClass}`}
          />
        </PmTextField>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!parsed.success}
          isPending={send.loading}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Send Code
        </PmButton>
      </form>
    </div>
  );
}
