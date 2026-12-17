"use client";

import { PmModal } from "@/components/ui";
import { AuthLogo } from "./AuthLogo";

/** Top of 3a and 3a-phone: logo placeholder, "Welcome to Creators.app", subtitle (centred). */
export function AuthWelcomeHeader() {
  return (
    <header className="flex flex-col items-center text-center">
      <AuthLogo />
      <PmModal.Heading className="mt-6 text-xl leading-7 font-semibold text-text-primary">
        Welcome to Creators.app
      </PmModal.Heading>
      <p className="mt-1 text-sm leading-6 text-text-secondary">Please sign in or sign up below.</p>
    </header>
  );
}
