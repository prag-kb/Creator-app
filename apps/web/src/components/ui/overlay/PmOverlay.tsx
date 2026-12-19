"use client";

import { Drawer, Dropdown, Popover } from "@heroui/react";
import type { ComponentProps } from "react";

export const PmPopover = Popover;
export const PmDropdown = Dropdown;
export const PmDrawer = Drawer;

export type PmPopoverProps = ComponentProps<typeof Popover>;
export type PmDropdownProps = ComponentProps<typeof Dropdown>;
export type PmDrawerProps = ComponentProps<typeof Drawer>;
