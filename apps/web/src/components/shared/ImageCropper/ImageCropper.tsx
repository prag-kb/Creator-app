"use client";

import { useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { useElementSize } from "@/hooks/useElementSize";

export type ImageCropArea = Area;

export type ImageCropperProps = {
  /** Image URL (e.g. from URL.createObjectURL). */
  image: string;
  /** 1 = fit. Controlled, so a slider elsewhere can drive it. */
  zoom: number;
  onZoomChange: (zoom: number) => void;
  /** Pixel area of the source image inside the crop shape; updates as the user drags / zooms. */
  onCropAreaChange: (area: ImageCropArea) => void;
  /** "round" (default) for avatars, "rect" for anything else. */
  shape?: "round" | "rect";
  /** Crop shape size as a fraction of the frame's width. Figma's avatar circle: 260 / 376 ≈ 0.69. */
  cropRatio?: number;
  minZoom?: number;
  maxZoom?: number;
  /** Classes for the square frame (size, radius, background). */
  className?: string;
};

/**
 * Reusable image cropper (react-easy-crop): the image moves and zooms under a fixed,
 * centred crop shape with a white outline. Drag to reposition; scroll / pinch to zoom.
 */
export function ImageCropper({
  image,
  zoom,
  onZoomChange,
  onCropAreaChange,
  shape = "round",
  cropRatio = 0.69,
  minZoom = 1,
  maxZoom = 3,
  className = "",
}: ImageCropperProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [frameRef, { width: frameWidth }] = useElementSize<HTMLDivElement>();
  const cropDiameter = Math.round(frameWidth * cropRatio);

  return (
    <div ref={frameRef} className={`relative aspect-square w-full overflow-hidden ${className}`}>
      {frameWidth > 0 && (
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          minZoom={minZoom}
          maxZoom={maxZoom}
          aspect={1}
          cropShape={shape}
          cropSize={{ width: cropDiameter, height: cropDiameter }}
          showGrid={false}
          objectFit="cover"
          onCropChange={setCrop}
          onZoomChange={onZoomChange}
          onCropComplete={(_, areaPixels) => onCropAreaChange(areaPixels)}
          style={{
            // Figma: white outline, picture outside the shape not dimmed.
            cropAreaStyle: { border: "2px solid white", color: "transparent" },
          }}
        />
      )}
    </div>
  );
}
