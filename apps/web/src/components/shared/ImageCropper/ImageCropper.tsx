"use client";

import { useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { useElementSize } from "@/hooks/useElementSize";

export type ImageCropArea = Area;

export type ImageCropperProps = {
  image: string;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onCropAreaChange: (area: ImageCropArea) => void;
  shape?: "round" | "rect";
  cropRatio?: number;
  minZoom?: number;
  maxZoom?: number;
  className?: string;
};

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
            cropAreaStyle: { border: "2px solid white", color: "transparent" },
          }}
        />
      )}
    </div>
  );
}
