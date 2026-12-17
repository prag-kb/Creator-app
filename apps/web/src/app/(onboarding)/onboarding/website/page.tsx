import type { Metadata } from "next";
import { OnboardingShell } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Here's your website",
};

/**
 * 3g — Here's your website.
 * PLACEHOLDER route so 3f "Continue" has somewhere to land. Replaced when the 3g Figma frames are built.
 */
export default function OnboardingWebsitePage() {
  return (
    <OnboardingShell>
      <main className="surface-card w-full max-w-[440px] p-10 text-center">
        <h1 className="text-2xl leading-10 font-semibold text-text-primary">Here&apos;s your website</h1>
      </main>
    </OnboardingShell>
  );
}
