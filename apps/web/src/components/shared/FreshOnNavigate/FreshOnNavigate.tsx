"use client";

import { Fragment, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export function FreshOnNavigate({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={bfcacheId}>{children}</Fragment>;
}
