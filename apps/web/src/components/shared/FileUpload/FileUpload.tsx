"use client";

import type { ReactNode } from "react";
import { PmButton, PmFileTrigger, type PmButtonProps } from "@/components/ui";

export type FileRejectionReason = "type" | "size";
export type FileRejection = { file: File; reason: FileRejectionReason };

export type FileUploadProps = {
  /** What the trigger shows: text, an icon, an avatar… */
  children: ReactNode;
  /** Called with the accepted files (never empty). `name` is echoed back. */
  onSelect: (files: File[], name?: string) => void;
  /** Called with files that failed `accept` or `maxSizeBytes`. `name` is echoed back. */
  onReject?: (rejections: FileRejection[], name?: string) => void;
  /** false (default): one file. true: several at once. */
  multiple?: boolean;
  /** Identifies this upload: set as the trigger's `name` and passed back to the callbacks. */
  name?: string;
  /** Classes for the trigger button. */
  className?: string;
  /** Allowed MIME types, e.g. ["image/png", "image/jpeg"]. Omit to allow any file. */
  accept?: string[];
  /** Files larger than this (in bytes) are rejected. */
  maxSizeBytes?: number;
  isDisabled?: boolean;
  /** Needed when `children` has no text (e.g. only an icon). */
  "aria-label"?: string;
  /** Look of the trigger button (HeroUI variants). Defaults to "ghost". */
  variant?: PmButtonProps["variant"];
  isIconOnly?: boolean;
};

function rejectionReason(file: File, accept?: string[], maxSizeBytes?: number): FileRejectionReason | null {
  if (accept && accept.length > 0 && !accept.includes(file.type)) return "type";
  if (maxSizeBytes !== undefined && file.size > maxSizeBytes) return "size";
  return null;
}

/**
 * Reusable file picker: a PmButton that opens the browser's file dialog (no native <input>
 * in our code). The dialog's type filter is only a hint, so every file is checked again
 * here against `accept` and `maxSizeBytes`.
 *
 *   <FileUpload accept={["image/png"]} name="avatar" onSelect={([file]) => …}>Upload</FileUpload>
 */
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
    if (files.length === 0) return; // dialog cancelled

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
