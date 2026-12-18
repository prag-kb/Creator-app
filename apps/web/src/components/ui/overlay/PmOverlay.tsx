"use client";

import { Drawer, Dropdown, Popover } from "@heroui/react";
import type { ComponentProps } from "react";

/**
 * HeroUI overlays other than Modal, passed straight through with all their parts.
 * - PmPopover: Root > Trigger + Content > Dialog (Copy hours).
 * - PmDropdown: Root > Trigger + Popover > Menu > Item (the "⋯" menu on an upcoming call).
 * - PmDrawer: side panel (request details); Backdrop takes isOpen / onOpenChange like PmModal.
 */
export const PmPopover = Popover;
export const PmDropdown = Dropdown;
export const PmDrawer = Drawer;

export type PmPopoverProps = ComponentProps<typeof Popover>;
export type PmDropdownProps = ComponentProps<typeof Dropdown>;
export type PmDrawerProps = ComponentProps<typeof Drawer>;
