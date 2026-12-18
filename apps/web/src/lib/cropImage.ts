/** Pixel rectangle of the source image to keep (what react-easy-crop reports). */
export type CropArea = { x: number; y: number; width: number; height: number };

/** Largest side of the saved avatar. Bigger crops are scaled down to keep uploads small. */
const MAX_OUTPUT_SIZE = 600;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the image to crop."));
    image.src = src;
  });
}

/**
 * Cuts `area` out of the image at `src` and returns it as a square File
 * (same type as the original: PNG stays PNG, JPG stays JPG).
 */
export async function cropImageToFile(src: string, area: CropArea, original: File): Promise<File> {
  const image = await loadImage(src);
  const size = Math.round(Math.min(area.width, area.height, MAX_OUTPUT_SIZE));

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);

  const type = original.type === "image/jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error("Crop failed."))), type, 0.92),
  );
  return new File([blob], original.name, { type });
}
