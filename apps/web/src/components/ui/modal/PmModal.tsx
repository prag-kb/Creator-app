"use client";

import { Modal } from "@heroui/react";

/**
 * HeroUI Modal, passed through with all its parts:
 * PmModal.Backdrop > PmModal.Container > PmModal.Dialog > PmModal.Heading / Body / Footer.
 * PmModal.Backdrop takes isOpen / onOpenChange, so it can be opened without a Trigger.
 */
export const PmModal = Modal;
export type PmModalBackdropProps = Modal["BackdropProps"];
export type PmModalContainerProps = Modal["ContainerProps"];
export type PmModalDialogProps = Modal["DialogProps"];
