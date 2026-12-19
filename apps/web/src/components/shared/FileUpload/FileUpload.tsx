"use client";

import type { ReactNode } from "react";
import { PmButton, PmFileTrigger, type PmButtonProps } from "@/components/ui";

export type FileRejectionReason = "type" | "size";
export type FileRejection = { file: File; reason: FileRejectionReason };

export type FileUploadProps = {
  children: ReactNode;
  onSelect: (files: File[], name?: string) => void;
  onReject?: (rejections: FileRejection[], name?: string) => void;
  multiple?: boolean;
  name?: string;
  className?: string;
  accept?: string[];
  maxSizeBytes?: number;
  isDisabled?: boolean;
  "aria-label"?: string;
  variant?: PmButtonProps["variant"];
  isIconOnly?: boolean;
};

function rejectionReason(file: File, accept?: string[], maxSizeBytes?: number): FileRejectionReason | null {
  if (accept && accept.length > 0 && !accept.includes(file.type)) return "type";
  if (maxSizeBytes !== undefined && file.size > maxSizeBytes) return "size";
  return null;
}

export function FileUpload({
  children,
  onSelect,
  onReject,
  multiple = false,
  name,
  className,
  accept,
  maxSizeBytes,
  isDisabled,
  "aria-label": ariaLabel,
  variant = "ghost",
  isIconOnly,
}: FileUploadProps) {
  function handleSelect(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;

    const accepted: File[] = [];
    const rejected: FileRejection[] = [];
    for (const file of files) {
      const reason = rejectionReason(file, accept, maxSizeBytes);
      if (reason) rejected.push({ file, reason });
      else accepted.push(file);
    }

    if (rejected.length > 0) onReject?.(rejected, name);
    if (accepted.length > 0) onSelect(accepted, name);
  }

  return (
    <PmFileTrigger acceptedFileTypes={accept} allowsMultiple={multiple} onSelect={handleSelect}>
      <PmButton
        name={name}
        variant={variant}
        isIconOnly={isIconOnly}
        isDisabled={isDisabled}
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </PmButton>
    </PmFileTrigger>
  );
}
