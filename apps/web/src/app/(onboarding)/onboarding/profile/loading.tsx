import { OnboardingShell, ProfileFormSkeleton } from "@/features/onboarding";

/**
 * Shown instantly while an onboarding route (3f, 3g) loads, e.g. right after sign-in,
 * so the user sees the card's skeleton over the faded landing page instead of a gap.
 */
export default function OnboardingLoading() {
  return (
    <OnboardingShell>
      <ProfileFormSkeleton />
    </OnboardingShell>
  );
}
