"use client";

import { Skeleton, type SkeletonProps } from "@heroui/react";

/** HeroUI Skeleton (shimmering placeholder block), passed through. Size it with className. */
export type PmSkeletonProps = SkeletonProps;
export function PmSkeleton(props: PmSkeletonProps) {
  return <Skeleton {...props} />;
}
