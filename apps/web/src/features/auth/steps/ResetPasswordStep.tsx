"use client";

import type { FormEvent } from "react";
import { PmButton } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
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
  const sendLink = useFetch(requestPasswordReset);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (props.stage !== "request" || sendLink.loading) return;
    const parsed = resetRequestFormSchema.safeParse({ email });
    if (!parsed.success) return;
    const result = await sendLink.execute(parsed.data.email);
    if (result.ok) props.onSent(result.data.email);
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
          <PmButton type="submit" fullWidth isPending={sendLink.loading} className={authPrimaryButtonClass}>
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
              isDisabled={sendLink.loading}
              onPress={() => sendLink.execute(email)}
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
