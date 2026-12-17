"use client";

import { PmButton, type PmButtonProps } from "@/components/ui";
import { useAuthModal } from "../context/AuthModalProvider";

/** A PmButton that opens the sign-in modal. Accepts every PmButton prop except onPress. */
export function AuthModalTrigger(props: Omit<PmButtonProps, "onPress">) {
  const { open } = useAuthModal();
  return <PmButton {...props} onPress={open} />;
}
