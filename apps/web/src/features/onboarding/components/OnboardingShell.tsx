import type { ReactNode } from "react";
import { LandingPage } from "@/features/landing";

export function OnboardingShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div inert>
        <LandingPage />
      </div>
      <div className="fixed inset-0 z-10 overflow-y-auto overscroll-contain scrim">
        <div className="flex min-h-full items-center justify-center p-4 sm:p-6">{children}</div>
      </div>
    </>
  );
}
