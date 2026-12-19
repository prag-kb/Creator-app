"use client";

import {
  ToggleButton,
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "@heroui/react";

export type PmToggleButtonGroupProps = ToggleButtonGroupProps;
export function PmToggleButtonGroup(props: PmToggleButtonGroupProps) {
  return <ToggleButtonGroup {...props} />;
}

export type PmToggleButtonProps = ToggleButtonProps;
export function PmToggleButton(props: PmToggleButtonProps) {
  return <ToggleButton {...props} />;
}
