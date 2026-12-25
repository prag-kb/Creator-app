import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonVariants, type ButtonVariants } from "@heroui/styles";

export type LinkButtonProps = ComponentProps<typeof Link> & ButtonVariants;

export function LinkButton({
  variant,
  size,
  fullWidth,
  isIconOnly,
  className,
  ...props
}: LinkButtonProps) {
  return (
    <Link
      className={buttonVariants({ variant, size, fullWidth, isIconOnly, className })}
      {...props}
    />
  );
}
