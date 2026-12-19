import type { Metadata } from "next";
import { WebsiteSetup } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Here's your website",
};

export default function OnboardingWebsitePage() {
  return <WebsiteSetup />;
}
