"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PmButton, PmModal } from "@/components/ui";
import { CaretDoubleLeft } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { getMe } from "@/api/onboardingApi";
import { OtpStep } from "../steps/OtpStep";
import { PasswordStep } from "../steps/PasswordStep";
import { ResetPasswordStep } from "../steps/ResetPasswordStep";
import { SignInStep } from "../steps/SignInStep";
import type { AuthStep } from "@/types/auth";

type AuthModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * Figma "Auth Card": 560 fixed width, hug height, radius 24, 1px Border/Default,
 * Surface/Raised fill, Elevation/MD shadow, centred over a white-washed landing page.
 * Closes with the "««" exit button, Esc, or a click outside the card.
 * The provider remounts this component on every open, so each open starts at 3a.
 *
 * On success it does NOT close itself: it navigates on (3f, or Bookings when the profile is already
 * complete) and stays open (button loading,
 * not dismissable) until the new route replaces the landing page. Closing first left the
 * landing page exposed and clickable while the next page was still loading.
 */
export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<AuthStep>({ name: "email" });
  // Remembered so going back to 3a / 3a-phone keeps what was typed.
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const router = useRouter();
  const [isFinishing, startFinishing] = useTransition();
  const backToEmail = () => setStep({ name: "email" });

  // Fetch both possible next pages while the user is still signing in, so the switch is quick.
  useEffect(() => {
    router.prefetch(ROUTES.onboardingProfile);
    router.prefetch(ROUTES.dashboard);
  }, [router]);

  /**
   * Logged in / signed up / verified. 3f is only for accounts that haven't completed their profile:
   * GET /api/me returns a profile once 3f was saved, so those go straight to the dashboard.
   * `isFinishing` stays true (modal loading, not dismissable) until the next page renders.
   */
  function finishAuth() {
    startFinishing(async () => {
      const me = await getMe().catch(() => null);
      router.push(me?.profile ? ROUTES.dashboard : ROUTES.onboardingProfile);
    });
  }

  return (
    <PmModal.Backdrop
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={!isFinishing}
      isKeyboardDismissDisabled={isFinishing}
      variant="transparent"
      className="scrim"
    >
      {/* Figma: "««" box to the right of the card (x≈1276, just below centre at 1440×960). Top-right on smaller screens. */}
      <PmButton
        isIconOnly
        variant="outline"
        aria-label="Close sign in"
        isDisabled={isFinishing}
        onPress={() => onOpenChange(false)}
        className="absolute top-4 right-4 z-10 h-9 w-10 min-w-0 rounded-lg border-border-default text-text-primary [--button-bg:var(--color-surface-raised)] [--button-bg-hover:var(--color-surface-chip)] md:h-9 lg:top-[calc(50%+16px)] lg:right-[122px]"
      >
        <CaretDoubleLeft />
      </PmButton>

      {/*
        HeroUI scales the full-screen container to 105% on open. With scroll="outside" that briefly
        overflows the backdrop, a 10px scrollbar appears, and the card jumps 5px right when it goes.
        So the container only fades, and the card itself does the scale-in (it never overflows).
      */}
      <PmModal.Container
        placement="center"
        scroll="outside"
        className="group/modal sm:p-6 data-[entering=true]:[animation-name:heroui-overlay-fade-in]"
      >
        <PmModal.Dialog className="surface-card w-full overflow-hidden p-0 group-data-[entering=true]/modal:[animation:heroui-overlay-enter-105_250ms_var(--ease-out-quad)] motion-reduce:animate-none sm:w-[560px] sm:max-w-none">
          {/* While moving on to 3f the card is locked (no Back / Edit / typing); its button keeps loading. */}
          <div inert={isFinishing} aria-busy={isFinishing}>
            {/* 3a / 3a-phone. `key` resets the field when switching method. */}
            {step.name === "email" && (
              <SignInStep
                key="email"
                method="email"
                defaultValue={email}
                onSwitchMethod={() => setStep({ name: "phone" })}
                onAccountResolved={(account) => {
                  setEmail(account.email);
                  setStep(
                    account.exists
                      ? { name: "password", email: account.email }
                      : { name: "create-password", email: account.email },
                  );
                }}
              />
            )}
            {step.name === "phone" && (
              <SignInStep
                key="phone"
                method="phone"
                defaultValue={phone}
                onSwitchMethod={backToEmail}
                onCodeSent={({ raw, display }) => {
                  setPhone(raw);
                  setStep({ name: "otp", phone: display });
                }}
              />
            )}

            {/* 3b / 3c */}
            {step.name === "password" && (
              <PasswordStep
                key="login"
                mode="login"
                email={step.email}
                onBack={backToEmail}
                onEdit={backToEmail}
                onForgotPassword={() => setStep({ name: "reset-request", email: step.email })}
                onSuccess={finishAuth}
                isFinishing={isFinishing}
              />
            )}
            {step.name === "create-password" && (
              <PasswordStep
                key="create"
                mode="create"
                email={step.email}
                onBack={backToEmail}
                onEdit={backToEmail}
                onSuccess={finishAuth}
                isFinishing={isFinishing}
              />
            )}

            {/* 3e */}
            {step.name === "otp" && (
              <OtpStep
                target={step.phone}
                onBack={() => setStep({ name: "phone" })}
                onVerified={finishAuth}
                isFinishing={isFinishing}
              />
            )}

            {/* 3b-r1 / 3b-r2 */}
            {step.name === "reset-request" && (
              <ResetPasswordStep
                key="request"
                stage="request"
                email={step.email}
                onBack={() => setStep({ name: "password", email: step.email })}
                onEdit={backToEmail}
                onSent={(sentTo) => setStep({ name: "reset-sent", email: sentTo })}
              />
            )}
            {step.name === "reset-sent" && (
              <ResetPasswordStep
                key="sent"
                stage="sent"
                email={step.email}
                onBack={() => setStep({ name: "reset-request", email: step.email })}
                onEdit={backToEmail}
                onBackToLogIn={() => setStep({ name: "password", email: step.email })}
              />
            )}
          </div>
        </PmModal.Dialog>
      </PmModal.Container>
    </PmModal.Backdrop>
  );
}
