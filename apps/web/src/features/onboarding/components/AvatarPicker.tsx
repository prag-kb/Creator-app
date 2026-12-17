"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { AvatarUpload } from "@/components/icons";

type AvatarPickerProps = {
  onChange: (file: File | null) => void;
};

/**
 * 3f avatar: the Figma "Avatar Upload" circle (90×90). Clicking opens the file picker;
 * a chosen photo shows in the circle. The crop / size-limit / upload-failed states come
 * with their Figma frames.
 */
export function AvatarPicker({ onChange }: AvatarPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Free the last preview's memory when the form goes away.
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewUrlRef.current = url;
    setPreviewUrl(url);
    onChange(file);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={previewUrl ? "Change profile photo" : "Add profile photo"}
        className="relative size-[90px] shrink-0 rounded-full text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-text-primary focus-visible:ring-offset-2"
      >
        {previewUrl ? (
          <Image
            src={previewUrl}
            alt=""
            fill
            unoptimized
            sizes="90px"
            className="rounded-full object-cover"
          />
        ) : (
          <AvatarUpload />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={handleFileChange}
      />
    </>
  );
}
