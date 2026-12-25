"use client";

import { useState, type FormEvent } from "react";
import { REGEXP_ONLY_DIGITS, Button, InputOTP } from "@/components/ui";
import { ErrorText } from "@/components/shared/ErrorText";
import { useCountdown } from "@/hooks/useCountdown";
import { sendOtp, verifyOtp } from "@/api/authApi";
import { AuthCardHeader } from "../components/AuthCardHeader";
import { authPrimaryButtonClass } from "@/styles/auth";
import { AUTH_MESSAGES, OTP_LENGTH, otpFormSchema } from "@/schemas/auth";

const RESEND_AFTER_SECONDS = 30;
const SLOT_INDEXES = Array.from({ length: OTP_LENGTH }, (_, index) => index);

type OtpStepProps = {
  target: string;
  onBack: () => void;
  onVerified: () => void;
  isFinishing?: boolean;
};

export function OtpStep({ target, onBack, onVerified, isFinishing = false }: OtpStepProps) {
  const [code, setCode] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const countdown = useCountdown(RESEND_AFTER_SECONDS);

  const isComplete = otpFormSchema.safeParse({ code }).success;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isComplete || isVerifying) return;

    setIsInvalid(false);
    setIsVerifying(true);
    try {
      await verifyOtp(target, code);
      onVerified();
    } catch {
      setIsInvalid(true);
    }
    setIsVerifying(false);
  }

  async function handleResend() {
    setIsResending(true);
    try {
      await sendOtp(target);
      countdown.restart();
      setCode("");
      setIsInvalid(false);
    } catch {
      // Not sent. The creator can press Resend again.
    }
    setIsResending(false);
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
        <InputOTP
          aria-label="Verification code"
          maxLength={OTP_LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          onChange={(value) => {
            setCode(value);
            setIsInvalid(false);
          }}
          isInvalid={isInvalid}
        >
          <InputOTP.Group className="w-full gap-2 sm:gap-6">
            {SLOT_INDEXES.map((index) => (
              <InputOTP.Slot
                key={index}
                index={index}
                className="h-14 rounded-[10px] text-text-primary data-[invalid=true]:text-danger"
              />
            ))}
          </InputOTP.Group>
        </InputOTP>

        {isInvalid && (
          <ErrorText announce className="mt-3 justify-center">
            {AUTH_MESSAGES.otpMismatch}
          </ErrorText>
        )}

        <p className="mt-5 text-center text-xs leading-5 text-text-secondary">
          Didn&apos;t get a code?{" "}
          <Button
            variant="ghost"
            isDisabled={!countdown.isDone || isResending}
            onPress={handleResend}
            className="inline-flex h-auto min-w-0 px-0 align-baseline text-xs font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline disabled:opacity-100 disabled:hover:no-underline md:h-auto"
          >
            {countdown.isDone ? "Resend" : `Resend in ${countdown.label}`}
          </Button>
        </p>

        <Button
          type="submit"
          fullWidth
          isDisabled={!isComplete}
          isPending={isVerifying || isFinishing}
          className={`mt-6 ${authPrimaryButtonClass}`}
        >
          Verify
        </Button>
      </form>
    </div>
  );
}
