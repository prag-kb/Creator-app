import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonVariants, type ButtonVariants } from "@heroui/styles";

export type PmLinkButtonProps = ComponentProps<typeof Link> & ButtonVariants;

export function PmLinkButton({
  variant,
  size,
  fullWidth,
  isIconOnly,
  className,
  ...props
}: PmLinkButtonProps) {
  return (
    <Link
      className={buttonVariants({ variant, size, fullWidth, isIconOnly, className })}
      {...props}
    />
  );
}
