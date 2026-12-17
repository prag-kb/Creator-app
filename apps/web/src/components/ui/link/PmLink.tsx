"use client";

import { Link, type LinkProps } from "@heroui/react";

/**
 * HeroUI Link, passed through. Use for plain text links (e.g. placeholder "#" links).
 * For in-app navigation between routes, PmLinkButton (Next.js Link) keeps client-side routing.
 */
export type PmLinkProps = LinkProps;
export function PmLink(props: PmLinkProps) {
  return <Link {...props} />;
}
