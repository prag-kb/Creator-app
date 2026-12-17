"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PmButton, PmModal } from "@/components/ui";
import { CaretDoubleLeft } from "@/components/icons";
import { ROUTES } from "@/lib/routes";
import { CreatePasswordStep } from "../steps/CreatePasswordStep";
import { EmailStep } from "../steps/EmailStep";
import { OtpStep } from "../steps/OtpStep";
import { PasswordStep } from "../steps/PasswordStep";
import { PhoneStep } from "../steps/PhoneStep";
import { ResetRequestStep } from "../steps/ResetRequestStep";
import { ResetSentStep } from "../steps/ResetSentStep";
import type { AuthStep } from "../types";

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
 * On success it does NOT close itself: it navigates to 3f and stays open (button loading,
 * not dismissable) until the new route replaces the landing page. Closing first left the
 * landing page exposed and clickable while /onboarding/profile was still loading.
 */
export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<AuthStep>({ name: "email" });
  // Remembered so going back to 3a / 3a-phone keeps what was typed.
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const router = useRouter();
  const [isFinishing, startFinishing] = useTransition();
  const backToEmail = () => setStep({ name: "email" });

  // Fetch 3f's code while the user is still signing in, so the switch is quick.
  useEffect(() => {
    router.prefetch(ROUTES.onboardingProfile);
  }, [router]);

  /** Logged in / signed up / verified: move on to 3f. `isFinishing` stays true until 3f renders. */
  function finishAuth() {
    startFinishing(() => router.push(ROUTES.onboardingProfile));
  }

  return (
    <PmModal.Backdrop
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={!isFinishing}
      isKeyboardDismissDisabled={isFinishing}
      variant="transparent"
      className="bg-scrim"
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
          {step.name === "email" && (
            <EmailStep
              defaultEmail={email}
              onAccountResolved={(account) => {
                setEmail(account.email);
                setStep(
                  account.exists
                    ? { name: "password", email: account.email }
                    : { name: "create-password", email: account.email },
                );
              }}
              onUseMobile={() => setStep({ name: "phone" })}
            />
          )}
          {step.name === "phone" && (
            <PhoneStep
              defaultPhone={phone}
              onUseEmail={backToEmail}
              onCodeSent={({ raw, display }) => {
                setPhone(raw);
                setStep({ name: "otp", phone: display });
              }}
            />
          )}
          {step.name === "password" && (
            <PasswordStep
              email={step.email}
              onBack={backToEmail}
              onEdit={backToEmail}
              onForgotPassword={() => setStep({ name: "reset-request", email: step.email })}
              onLoggedIn={finishAuth}
              isFinishing={isFinishing}
            />
          )}
          {step.name === "create-password" && (
            <CreatePasswordStep
              email={step.email}
              onBack={backToEmail}
              onEdit={backToEmail}
              onAccountCreated={finishAuth}
              isFinishing={isFinishing}
            />
          )}
          {step.name === "otp" && (
            <OtpStep
              target={step.phone}
              onBack={() => setStep({ name: "phone" })}
              onVerified={finishAuth}
              isFinishing={isFinishing}
            />
          )}
          {step.name === "reset-request" && (
            <ResetRequestStep
              email={step.email}
              onBack={() => setStep({ name: "password", email: step.email })}
              onEdit={backToEmail}
              onSent={(sentTo) => setStep({ name: "reset-sent", email: sentTo })}
            />
          )}
          {step.name === "reset-sent" && (
            <ResetSentStep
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
