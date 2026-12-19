"use client";

import { Link, type LinkProps } from "@heroui/react";

export type PmLinkProps = LinkProps;
export function PmLink(props: PmLinkProps) {
  return <Link {...props} />;
}
