import type { Metadata } from "next";
import { OnboardingShell, ProfileForm } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Complete your profile",
};

export default function OnboardingProfilePage() {
  return (
    <OnboardingShell>
      <ProfileForm />
    </OnboardingShell>
  );
}
