import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonVariants, type ButtonVariants } from "@heroui/styles";

export type PmLinkButtonProps = ComponentProps<typeof Link> & ButtonVariants;

/**
 * A Next.js link styled as a HeroUI button. Use it for navigation;
 * use PmButton for actions. Stays a server component.
 */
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
