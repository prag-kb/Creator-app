"use client";

import { useState, type FormEvent } from "react";
import { PmButton, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { sendOtp } from "@/api/authApi";
import { PHONE_MAX_LENGTH, phoneFormSchema } from "@/schemas/auth";
import { authInputClass, authPrimaryButtonClass } from "@/styles/auth";
import { AuthCardHeader } from "../components/AuthCardHeader";

type PhoneStepProps = {
  defaultValue?: string;
  onCodeSent: (phone: { raw: string; display: string }) => void;
};

// Keeps digits, and a plus sign only at the start.
function cleanPhoneInput(value: string) {
  const plus = value.trim().startsWith("+") ? "+" : "";
  return (plus + value.replace(/\D/g, "")).slice(0, PHONE_MAX_LENGTH);
}

export function PhoneStep({ defaultValue = "", onCodeSent }: PhoneStepProps) {
  const [phone, setPhone] = useState(defaultValue);
  const [isSending, setIsSending] = useState(false);
  const parsed = phoneFormSchema.safeParse({ phone });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending || !parsed.success) return;

    setIsSending(true);
    try {
      const sent = await sendOtp(parsed.data.phone);
      onCodeSent({ raw: phone, display: sent.target });
    } catch {
      // Not sent. The creator can press the button again.
    }
    setIsSending(false);
  }

  return (
    <div className="px-6 pt-8 pb-6 sm:px-12 sm:pt-12 sm:pb-8">
      <AuthCardHeader variant="welcome" />

      <form noValidate onSubmit={handleSubmit} className="mt-4">
        <PmTextField
          name="phone"
          type="tel"
          value={phone}
          onChange={(value) => setPhone(cleanPhoneInput(value))}
          className="flex flex-col gap-0"
        >
          <PmLabel className="text-sm font-medium text-text-primary">Mobile number</PmLabel>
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
          isPending={isSending}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Send Code
        </PmButton>
      </form>
    </div>
  );
}
