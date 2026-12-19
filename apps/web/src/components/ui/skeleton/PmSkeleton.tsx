"use client";

import { Skeleton, type SkeletonProps } from "@heroui/react";

export type PmSkeletonProps = SkeletonProps;
export function PmSkeleton(props: PmSkeletonProps) {
  return <Skeleton {...props} />;
}
