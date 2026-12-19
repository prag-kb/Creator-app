"use client";

import { Button, type ButtonProps } from "@heroui/react";

export type PmButtonProps = ButtonProps;

export function PmButton(props: PmButtonProps) {
  return <Button {...props} />;
}
