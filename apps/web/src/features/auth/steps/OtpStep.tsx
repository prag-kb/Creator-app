"use client";

import { useState, type FormEvent } from "react";
import { PM_OTP_DIGITS_ONLY, PmButton, PmInputOTP } from "@/components/ui";
import { ErrorText } from "@/components/shared/ErrorText";
import { useCountdown } from "@/hooks/useCountdown";
import { useFetch } from "@/hooks/useFetch";
import { sendOtp, verifyOtp } from "@/api/authApi";
import { AuthCardHeader } from "../components/AuthCardHeader";
import { authPrimaryButtonClass } from "@/styles/auth";
import { AUTH_MESSAGES, OTP_LENGTH, otpFormSchema } from "@/schemas/auth";

const RESEND_AFTER_SECONDS = 30;
const SLOT_INDEXES = Array.from({ length: OTP_LENGTH }, (_, index) => index);

type OtpStepProps = {
  /** Where the code went, in Figma's format: "+91 98765 43210". */
  target: string;
  onBack: () => void;
  /** Code accepted: the app moves on to 3f. */
  onVerified: () => void;
  /** True while 3f is loading: keeps "Verify" in its loading state. */
  isFinishing?: boolean;
};

/** 3e — OTP Verification, ACC-004 default and Filled (Active). "Verify" enables at 6 digits. */
export function OtpStep({ target, onBack, onVerified, isFinishing = false }: OtpStepProps) {
  const [code, setCode] = useState("");
  const verify = useFetch(verifyOtp);
  const resend = useFetch(sendOtp);
  const countdown = useCountdown(RESEND_AFTER_SECONDS);

  const isComplete = otpFormSchema.safeParse({ code }).success;
  const isInvalid = verify.error !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isComplete || verify.loading) return;
    const result = await verify.execute(target, code);
    if (result.ok) onVerified();
  }

  async function handleResend() {
    const result = await resend.execute(target);
    if (result.ok) {
      countdown.restart();
      setCode("");
      verify.reset();
    }
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthCardHeader
        variant="step"
        title="Enter verification code"
        subtitle={`We sent a ${OTP_LENGTH}-digit code to ${target}.`}
        onBack={onBack}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-6">
        <PmInputOTP
          aria-label="Verification code"
          maxLength={OTP_LENGTH}
          pattern={PM_OTP_DIGITS_ONLY}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(value) => {
            setCode(value);
            if (verify.error) verify.reset();
          }}
          isInvalid={isInvalid}
        >
          <PmInputOTP.Group className="w-full gap-2 sm:gap-6">
            {SLOT_INDEXES.map((index) => (
              // Figma's error state: red border (HeroUI's invalid style) and red digits.
              <PmInputOTP.Slot
                key={index}
                index={index}
                className="h-14 rounded-[10px] text-text-primary data-[invalid=true]:text-danger"
              />
            ))}
          </PmInputOTP.Group>
        </PmInputOTP>

        {isInvalid && (
          <ErrorText announce className="mt-3 justify-center">
            {AUTH_MESSAGES.otpMismatch}
          </ErrorText>
        )}

        <p className="mt-5 text-center text-xs leading-5 text-text-secondary">
          Didn&apos;t get a code?{" "}
          {/* Disabled for 30s (useCountdown), then enabled to resend the code in place. */}
          <PmButton
            variant="ghost"
            isDisabled={!countdown.isDone || resend.loading}
            onPress={handleResend}
            className="inline-flex h-auto min-w-0 px-0 align-baseline text-xs font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline disabled:opacity-100 disabled:hover:no-underline md:h-auto"
          >
            {countdown.isDone ? "Resend" : `Resend in ${countdown.label}`}
          </PmButton>
        </p>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!isComplete}
          isPending={verify.loading || isFinishing}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Verify
        </PmButton>
      </form>
    </div>
  );
}
