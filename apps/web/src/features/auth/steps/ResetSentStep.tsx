"use client";

import { PmButton } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { requestPasswordReset } from "../api/authApi";
import { AuthStepIntro } from "../components/AuthStepIntro";
import { authPrimaryButtonClass } from "../styles";

/** Not in Figma: feedback after "Resend link". */
const RESENT = "We've sent another link.";
const RESEND_FAILED = "We couldn't resend the link. Please try again.";

type ResetSentStepProps = {
  email: string;
  onBack: () => void;
  onEdit: () => void;
  /** "Back to Log In": return to 3b. */
  onBackToLogIn: () => void;
};

/** 3b-recovery-2 — Check Your Inbox, ACC-006. "Resend link" sends again without leaving the screen. */
export function ResetSentStep({ email, onBack, onEdit, onBackToLogIn }: ResetSentStepProps) {
  const resend = useFetch(requestPasswordReset);

  const status =
    resend.status === "success" ? RESENT : resend.status === "error" ? RESEND_FAILED : null;

  return (
    <div className="px-6 pt-8 pb-8 sm:px-12 sm:pt-10 sm:pb-12">
      <AuthStepIntro
        email={email}
        title="Check your inbox"
        subtitle={`We've sent a password reset link to ${email}.`}
        onBack={onBack}
        onEdit={onEdit}
      />

      <PmButton fullWidth onPress={onBackToLogIn} className={`mt-6 ${authPrimaryButtonClass}`}>
        Back to Log In
      </PmButton>

      <p className="mt-5 text-xs leading-5 text-text-secondary">
        Didn&apos;t get it?{" "}
        <PmButton
          variant="ghost"
          isDisabled={resend.loading}
          onPress={() => resend.execute(email)}
          className="inline-flex h-auto min-w-0 px-0 align-baseline text-xs font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline disabled:opacity-60 md:h-auto"
        >
          {resend.loading ? "Sending…" : "Resend link"}
        </PmButton>
      </p>
      <p
        role="status"
        className={`mt-1 min-h-4 text-xs leading-4 ${resend.status === "error" ? "text-danger" : "text-text-secondary"}`}
      >
        {status}
      </p>
    </div>
  );
}
