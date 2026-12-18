"use client";

import { useState } from "react";
import { PmButton, PmModal, PmSlider } from "@/components/ui";
import { BigZoom, SmallZoom, Warning } from "@/components/icons";
import { ImageCropper, type ImageCropArea } from "@/components/shared/ImageCropper";
import { useFetch } from "@/hooks/useFetch";
import { primaryButtonClass } from "@/styles/classes";
import { uploadAvatar } from "@/api/onboardingApi";
import { cropImageToFile } from "@/lib/cropImage";
import { PROFILE_MESSAGES } from "@/schemas/onboarding";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

const cancelButtonClass =
  "h-12 w-40 shrink-0 rounded-[10px] text-sm font-normal text-text-primary [--button-bg-hover:var(--color-surface-chip)] md:h-12";

export type PendingPhoto = { file: File; url: string };

type CropPhotoModalProps = {
  /** The photo just picked; null keeps the modal closed. */
  photo: PendingPhoto | null;
  onCancel: () => void;
  /** Cropped AND uploaded. */
  onSave: (cropped: File) => void;
};

/**
 * 3f — Crop Photo (After Upload) and Crop Photo (Upload Failed). 440-wide card.
 * "Save Photo" crops, then uploads (PLUG: uploadAvatar). If the upload fails the card switches to
 * Figma's "Upload failed" view; "Try Again" re-sends the same crop.
 */
export function CropPhotoModal({ photo, onCancel, onSave }: CropPhotoModalProps) {
  return (
    <PmModal.Backdrop
      isOpen={photo !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
      isDismissable
      variant="transparent"
      className="bg-transparent"
    >
      {/* Same open animation fix as the auth modal: only the card scales, never the full-screen container. */}
      <PmModal.Container
        placement="center"
        scroll="outside"
        className="group/modal sm:p-6 data-[entering=true]:[animation-name:heroui-overlay-fade-in]"
      >
        <PmModal.Dialog className="surface-card w-full overflow-hidden p-0 group-data-[entering=true]/modal:[animation:heroui-overlay-enter-105_250ms_var(--ease-out-quad)] motion-reduce:animate-none sm:w-[440px] sm:max-w-none">
          {/* Remounts per photo, so zoom / position start fresh each time. */}
          {photo && <CropPhotoContent key={photo.url} photo={photo} onCancel={onCancel} onSave={onSave} />}
        </PmModal.Dialog>
      </PmModal.Container>
    </PmModal.Backdrop>
  );
}

function CropPhotoContent({
  photo,
  onCancel,
  onSave,
}: {
  photo: PendingPhoto;
  onCancel: () => void;
  onSave: (cropped: File) => void;
}) {
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<ImageCropArea | null>(null);
  const [cropped, setCropped] = useState<File | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const crop = useFetch(cropImageToFile);
  const upload = useFetch(uploadAvatar);

  async function send(file: File) {
    const result = await upload.execute(file);
    if (result.ok) onSave(result.data.file);
    else setHasFailed(true);
  }

  async function handleSave() {
    if (!area) return;
    const result = await crop.execute(photo.url, area, photo.file);
    if (!result.ok) return;
    setCropped(result.data);
    await send(result.data);
  }

  if (hasFailed && cropped) {
    return (
      <div className="px-6 pt-8 pb-8 sm:px-8">
        <PmModal.Heading className="text-center text-[22px] leading-7 font-semibold text-text-primary">
          {PROFILE_MESSAGES.uploadFailedTitle}
        </PmModal.Heading>
        <p className="mx-auto mt-4 max-w-[340px] text-center text-xs leading-[18px] text-text-secondary">
          {PROFILE_MESSAGES.uploadFailedBody}
        </p>

        <div
          role="alert"
          className="mt-5 flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-xl bg-surface-chip"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-white">
            <Warning className="size-5 text-text-primary" />
          </span>
          <span className="text-xs text-text-primary">{PROFILE_MESSAGES.uploadFailedTitle}</span>
        </div>

        <div className="mt-6 flex gap-3">
          <PmButton variant="ghost" onPress={onCancel} className={cancelButtonClass}>
            Cancel
          </PmButton>
          <PmButton
            isPending={upload.loading}
            onPress={() => send(cropped)}
            className={`flex-1 ${primaryButtonClass}`}
          >
            Try Again
          </PmButton>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 pt-8 pb-8 sm:px-8">
      <PmModal.Heading className="text-center text-[22px] leading-7 font-semibold text-text-primary">
        Crop your photo
      </PmModal.Heading>
      <p className="mx-auto mt-4 max-w-[340px] text-center text-xs leading-[18px] text-text-secondary">
        For best results, use a PNG or JPG image at least 300 × 300px.
      </p>

      <ImageCropper
        image={photo.url}
        zoom={zoom}
        onZoomChange={setZoom}
        onCropAreaChange={setArea}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        className="mt-5 rounded-xl bg-surface-chip"
      />

      <div className="mt-5 flex items-center gap-3">
        <PmButton
          isIconOnly
          variant="ghost"
          aria-label="Zoom out"
          onPress={() => setZoom((value) => clampZoom(value - ZOOM_STEP))}
          className="size-5 min-w-0 text-text-primary [--button-bg-hover:transparent] md:size-5"
        >
          <SmallZoom className="size-4" />
        </PmButton>
        <PmSlider
          aria-label="Zoom"
          minValue={MIN_ZOOM}
          maxValue={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(value) => setZoom(Array.isArray(value) ? value[0] : value)}
          className="flex-1"
        >
          <PmSlider.Track className="h-3.5 rounded-full border-0 bg-transparent before:absolute before:inset-x-0 before:top-1/2 before:h-1 before:-translate-y-1/2 before:rounded-full before:bg-slider-track">
            <PmSlider.Fill className="bg-transparent" />
            <PmSlider.Thumb className="size-3.5 rounded-full bg-slider-thumb after:hidden" />
          </PmSlider.Track>
        </PmSlider>
        <PmButton
          isIconOnly
          variant="ghost"
          aria-label="Zoom in"
          onPress={() => setZoom((value) => clampZoom(value + ZOOM_STEP))}
          className="size-5 min-w-0 text-text-primary [--button-bg-hover:transparent] md:size-5"
        >
          <BigZoom className="size-5" />
        </PmButton>
      </div>

      <div className="mt-6 flex gap-3">
        <PmButton variant="ghost" onPress={onCancel} className={cancelButtonClass}>
          Cancel
        </PmButton>
        <PmButton
          isDisabled={!area}
          isPending={crop.loading || upload.loading}
          onPress={handleSave}
          className={`flex-1 ${primaryButtonClass}`}
        >
          Save Photo
        </PmButton>
      </div>
    </div>
  );
}
