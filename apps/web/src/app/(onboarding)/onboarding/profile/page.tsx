import type { Metadata } from "next";
import { OnboardingShell, ProfileForm } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Complete your profile",
};

/** 3f — reached after Log In (3b), Create Account (3c) or OTP verify (3e). */
export default function OnboardingProfilePage() {
  return (
    <OnboardingShell>
      <ProfileForm />
    </OnboardingShell>
  );
}
