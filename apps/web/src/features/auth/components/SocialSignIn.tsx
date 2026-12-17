"use client";

import { PmButton } from "@/components/ui";
import { AppleLogo, GoogleLogo } from "@/components/icons";

const socialButtonClass =
  "h-10 w-full gap-2.5 rounded-[10px] border border-border-default text-sm font-semibold md:h-10 " +
  "[--button-bg:var(--color-surface-subtle)] [--button-bg-hover:var(--color-border-default)] [--button-fg:var(--color-text-primary)]";

/** "Sign in with Google" / "Sign in with Apple". Mocked until real OAuth is wired up. */
export function SocialSignIn() {
  return (
    <div className="flex flex-col gap-3">
      <PmButton variant="outline" className={socialButtonClass}>
        <GoogleLogo />
        Sign in with Google
      </PmButton>
      <PmButton variant="outline" className={socialButtonClass}>
        <AppleLogo />
        Sign in with Apple
      </PmButton>
    </div>
  );
}
