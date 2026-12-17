"use client";

import { Button, type ButtonProps } from "@heroui/react";

export type PmButtonProps = ButtonProps;

/** HeroUI Button with its props passed straight through. Swap the library here only. */
export function PmButton(props: PmButtonProps) {
  return <Button {...props} />;
}
