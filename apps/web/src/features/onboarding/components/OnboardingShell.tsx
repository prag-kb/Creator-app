import type { ReactNode } from "react";
import { LandingPage } from "@/features/landing";

/**
 * Figma draws the onboarding cards (3f, 3g) over the same white-washed landing page as the
 * auth card. The landing page is `inert` here: visible, but not clickable or focusable.
 */
export function OnboardingShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div inert>
        <LandingPage />
      </div>
      <div className="fixed inset-0 z-10 overflow-y-auto overscroll-contain bg-scrim">
        <div className="flex min-h-full items-center justify-center p-4 sm:p-6">{children}</div>
      </div>
    </>
  );
}
