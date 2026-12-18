"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AvatarUpload } from "@/components/icons";
import { ErrorText } from "@/components/shared/ErrorText";
import { FileUpload, type FileRejection } from "@/components/shared/FileUpload";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, PROFILE_MESSAGES } from "@/schemas/onboarding";
import { CropPhotoModal, type PendingPhoto } from "./CropPhotoModal";

type AvatarPickerProps = {
  /** The cropped, uploaded photo. */
  onChange: (file: File) => void;
  /** True while "Crop your photo" is open (3f hides its card then, as in Figma). */
  onCroppingChange?: (isCropping: boolean) => void;
  /** Show Figma's "A profile photo is required" (the parent decides when). */
  showRequired?: boolean;
};

/**
 * 3f avatar: the Figma "Avatar Upload" circle (90×90). Pick a PNG/JPG under 5MB -> "Crop your
 * photo" -> "Save Photo" crops + uploads it into the circle. A rejected file or a missing photo
 * shows Figma's red ring + "⚠" message.
 */
export function AvatarPicker({ onChange, onCroppingChange, showRequired = false }: AvatarPickerProps) {
  const [pending, setPending] = useState<PendingPhoto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  // Object URLs hold memory until revoked; refs let the unmount cleanup see the latest ones.
  const urls = useRef<{ pending: string | null; preview: string | null }>({ pending: null, preview: null });

  useEffect(() => {
    const current = urls.current;
    return () => {
      if (current.pending) URL.revokeObjectURL(current.pending);
      if (current.preview) URL.revokeObjectURL(current.preview);
    };
  }, []);

  const error = fileError ?? (showRequired && !previewUrl ? PROFILE_MESSAGES.photoRequired : null);

  function setPendingPhoto(next: PendingPhoto | null) {
    if (urls.current.pending) URL.revokeObjectURL(urls.current.pending);
    urls.current.pending = next?.url ?? null;
    setPending(next);
    onCroppingChange?.(next !== null);
  }

  function handleSelect([file]: File[]) {
    setFileError(null);
    setPendingPhoto({ file, url: URL.createObjectURL(file) });
  }

  function handleReject([rejection]: FileRejection[]) {
    setFileError(
      rejection.reason === "size" ? PROFILE_MESSAGES.photoTooLarge : PROFILE_MESSAGES.photoWrongType,
    );
  }

  function handleSave(uploaded: File) {
    if (urls.current.preview) URL.revokeObjectURL(urls.current.preview);
    const url = URL.createObjectURL(uploaded);
    urls.current.preview = url;
    setPreviewUrl(url);
    setFileError(null);
    onChange(uploaded);
    setPendingPhoto(null);
  }

  return (
    <div className="flex flex-col items-center">
      <FileUpload
        name="avatar"
        accept={AVATAR_TYPES}
        maxSizeBytes={AVATAR_MAX_BYTES}
        onSelect={handleSelect}
        onReject={handleReject}
        isIconOnly
        aria-label={previewUrl ? "Change profile photo" : "Add profile photo"}
        className={`relative size-[90px] min-w-0 rounded-full p-0 text-text-primary [--button-bg-hover:transparent] md:size-[90px] ${
          error ? "ring-2 ring-border-error" : ""
        }`}
      >
        {previewUrl ? (
          <Image src={previewUrl} alt="" fill unoptimized sizes="90px" className="rounded-full object-cover" />
        ) : (
          // Explicit size: HeroUI's button styles shrink every SVG inside a button to 16px.
          <AvatarUpload className="size-[90px]" />
        )}
      </FileUpload>

      {/* Figma PRO-002: once a photo is in, "Replace Photo" sits 6px under the avatar. */}
      {previewUrl && (
        <FileUpload
          name="avatar"
          accept={AVATAR_TYPES}
          maxSizeBytes={AVATAR_MAX_BYTES}
          onSelect={handleSelect}
          onReject={handleReject}
          className="mt-1.5 h-auto min-w-0 px-0 text-[13px] leading-4 font-medium text-text-secondary [--button-bg-hover:transparent] hover:text-text-primary hover:underline md:h-auto"
        >
          Replace Photo
        </FileUpload>
      )}

      {error && (
        <ErrorText announce className="mt-3">
          {error}
        </ErrorText>
      )}

      <CropPhotoModal photo={pending} onCancel={() => setPendingPhoto(null)} onSave={handleSave} />
    </div>
  );
}
