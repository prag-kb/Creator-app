"use client";

import { PmButton, type PmButtonProps } from "@/components/ui";
import { useAuthModal } from "@/context/AuthModalProvider";

export function AuthModalTrigger(props: Omit<PmButtonProps, "onPress">) {
  const { open } = useAuthModal();
  return <PmButton {...props} onPress={open} />;
}
