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

export function AuthModal({ isOpen, onOpenChange }: AuthModalProps) {
  const [step, setStep] = useState<AuthStep>({ name: "email" });
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const router = useRouter();
  const [isFinishing, startFinishing] = useTransition();
  const backToEmail = () => setStep({ name: "email" });

  useEffect(() => {
    router.prefetch(ROUTES.onboardingProfile);
    router.prefetch(ROUTES.dashboard);
  }, [router]);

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


      <PmModal.Container
        placement="center"
        scroll="outside"
        className="group/modal sm:p-6 data-[entering=true]:[animation-name:heroui-overlay-fade-in]"
      >
        <PmModal.Dialog className="surface-card w-full overflow-hidden p-0 group-data-[entering=true]/modal:[animation:heroui-overlay-enter-105_250ms_var(--ease-out-quad)] motion-reduce:animate-none sm:w-[560px] sm:max-w-none">
          <div inert={isFinishing} aria-busy={isFinishing}>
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

            {step.name === "otp" && (
              <OtpStep
                target={step.phone}
                onBack={() => setStep({ name: "phone" })}
                onVerified={finishAuth}
                isFinishing={isFinishing}
              />
            )}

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
