"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AvatarUpload } from "@/components/icons";
import { FileUpload } from "@/components/shared/FileUpload";
import { CropPhotoModal, type PendingPhoto } from "./CropPhotoModal";

const ACCEPTED_TYPES = ["image/png", "image/jpeg"];

type AvatarPickerProps = {
  /** The cropped photo (what gets uploaded). */
  onChange: (file: File) => void;
  /** True while "Crop your photo" is open (3f hides its card then, as in Figma). */
  onCroppingChange?: (isCropping: boolean) => void;
};

/**
 * 3f avatar: the Figma "Avatar Upload" circle (90×90). Pick a PNG/JPG -> "Crop your photo"
 * -> "Save Photo" puts the cropped photo in the circle; "Cancel" keeps the previous one.
 */
export function AvatarPicker({ onChange, onCroppingChange }: AvatarPickerProps) {
  const [pending, setPending] = useState<PendingPhoto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // Object URLs hold memory until revoked; refs let the unmount cleanup see the latest ones.
  const urls = useRef<{ pending: string | null; preview: string | null }>({ pending: null, preview: null });

  useEffect(() => {
    const current = urls.current;
    return () => {
      if (current.pending) URL.revokeObjectURL(current.pending);
      if (current.preview) URL.revokeObjectURL(current.preview);
    };
  }, []);

  function setPendingPhoto(next: PendingPhoto | null) {
    if (urls.current.pending) URL.revokeObjectURL(urls.current.pending);
    urls.current.pending = next?.url ?? null;
    setPending(next);
    onCroppingChange?.(next !== null);
  }

  function handleSelect([file]: File[]) {
    setPendingPhoto({ file, url: URL.createObjectURL(file) });
  }

  function handleSave(cropped: File) {
    if (urls.current.preview) URL.revokeObjectURL(urls.current.preview);
    const url = URL.createObjectURL(cropped);
    urls.current.preview = url;
    setPreviewUrl(url);
    onChange(cropped);
    setPendingPhoto(null);
  }

  return (
    <>
      <FileUpload
        name="avatar"
        accept={ACCEPTED_TYPES}
        onSelect={handleSelect}
        isIconOnly
        aria-label={previewUrl ? "Change profile photo" : "Add profile photo"}
        className="relative size-[90px] min-w-0 rounded-full p-0 text-text-primary [--button-bg-hover:transparent] md:size-[90px]"
      >
        {previewUrl ? (
          <Image src={previewUrl} alt="" fill unoptimized sizes="90px" className="rounded-full object-cover" />
        ) : (
          // Explicit size: HeroUI's button styles shrink every SVG inside a button to 16px.
          <AvatarUpload className="size-[90px]" />
        )}
      </FileUpload>

      <CropPhotoModal photo={pending} onCancel={() => setPendingPhoto(null)} onSave={handleSave} />
    </>
  );
}
