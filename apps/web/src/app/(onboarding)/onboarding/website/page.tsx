import type { Metadata } from "next";
import { WebsiteSetup } from "@/features/onboarding";

export const metadata: Metadata = {
  title: "Here's your website",
};

/** 3g — reached from 3f "Continue". A full page (no landing page behind it). */
export default function OnboardingWebsitePage() {
  return <WebsiteSetup />;
}
