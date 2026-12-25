"use client";

import { useState, type FormEvent } from "react";
import { PmButton } from "@/components/ui";
import { requestPasswordReset } from "@/api/authApi";
import { AuthCardHeader } from "../components/AuthCardHeader";
import { authPrimaryButtonClass } from "@/styles/auth";
import { resetRequestFormSchema } from "@/schemas/auth";

type CommonProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
};

export type ResetPasswordStepProps = CommonProps &
  (
    | { stage: "request";  onSent: (email: string) => void }
    | { stage: "sent"; onBackToLogIn: () => void }
  );


export function ResetPasswordStep(props: ResetPasswordStepProps) {
  const { stage, email, onBack, onEdit } = props;
  const [isSending, setIsSending] = useState(false);

  async function sendLink() {
    setIsSending(true);
    try {
      const sent = await requestPasswordReset(email);
      if (props.stage === "request") props.onSent(sent.email);
    } catch {
      // Not sent. The creator can press the button again.
    }
    setIsSending(false);
  }

  function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending || !resetRequestFormSchema.safeParse({ email }).success) return;
    void sendLink();
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthCardHeader
        variant="step"
        title={stage === "request" ? "Reset your password" : "Check your inbox"}
        subtitle={
          stage === "request"
            ? "We'll send a reset link to the email above."
            : `We've sent a password reset link to ${email}.`
        }
        onBack={onBack}
        emailChip={{ email, onEdit }}
      />

      {props.stage === "request" ? (
        <form noValidate onSubmit={handleRequest} className="mt-6">
          <PmButton type="submit" fullWidth isPending={isSending} className={authPrimaryButtonClass}>
            Send Reset Link
          </PmButton>
        </form>
      ) : (
        <>
          <PmButton fullWidth onPress={props.onBackToLogIn} className={`mt-6 ${authPrimaryButtonClass}`}>
            Back to Log In
          </PmButton>
          <p className="mt-5 text-xs leading-5 text-text-secondary">
            Didn&apos;t get it?{" "}
            <PmButton
              variant="ghost"
              isDisabled={isSending}
              onPress={() => void sendLink()}
              className="inline-flex h-auto min-w-0 px-0 align-baseline text-xs font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline md:h-auto"
            >
              Resend link
            </PmButton>
          </p>
        </>
      )}
    </div>
  );
}
