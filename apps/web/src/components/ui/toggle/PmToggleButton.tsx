"use client";

import {
  ToggleButton,
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "@heroui/react";

/**
 * HeroUI ToggleButtonGroup + ToggleButton, passed through. With selectionMode="single" and
 * disallowEmptySelection the group behaves like a picker (colour swatches, font options).
 * Selected buttons get data-selected="true" for styling.
 */
export type PmToggleButtonGroupProps = ToggleButtonGroupProps;
export function PmToggleButtonGroup(props: PmToggleButtonGroupProps) {
  return <ToggleButtonGroup {...props} />;
}

export type PmToggleButtonProps = ToggleButtonProps;
export function PmToggleButton(props: PmToggleButtonProps) {
  return <ToggleButton {...props} />;
}
