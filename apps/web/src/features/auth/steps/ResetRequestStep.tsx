"use client";

import type { FormEvent } from "react";
import { PmButton } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { requestPasswordReset } from "../api/authApi";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { authPrimaryButtonClass } from "../styles";
import { resetRequestFormSchema } from "../zSchema";

/** Not in Figma: shown if sending the link fails. */
const SEND_FAILED = "We couldn't send the link. Please try again.";

type ResetRequestStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** Link sent: go to 3b-r2. */
  onSent: (email: string) => void;
};

/** 3b-recovery-1 — Reset Password (Request), ACC-006. */
export function ResetRequestStep({ email, onBack, onEdit, onSent }: ResetRequestStepProps) {
  const sendLink = useFetch(requestPasswordReset);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendLink.loading) return;
    const parsed = resetRequestFormSchema.safeParse({ email });
    if (!parsed.success) return;
    const result = await sendLink.execute(parsed.data.email);
    if (result.ok) onSent(result.data.email);
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthStepIntro
        email={email}
        title="Reset your password"
        subtitle="We'll send a reset link to the email above."
        onBack={onBack}
        onEdit={onEdit}
      />

      <form noValidate onSubmit={handleSubmit} className="mt-6">
        <PmButton
          type="submit"
          fullWidth
          isPending={sendLink.loading}
          className={authPrimaryButtonClass}
        >
          Send Reset Link
        </PmButton>
        {sendLink.error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {SEND_FAILED}
          </p>
        )}
      </form>
    </div>
  );
}
