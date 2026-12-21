import { homeCuration } from "@/lib/home/curation";
import type { ImagesData, OptimizedImageData } from "@/types/photo";

// Cinematic Signature (E1): the hero is one stable photograph. Its ID comes
// from the home curation, so the hero never selects photography on its own.
export const heroConfig = {
  photoId: String(homeCuration.heroPhotoId),
} as const;

export function getHeroImage(imagesData: ImagesData): OptimizedImageData {
  const image = imagesData.images.find((entry) => entry.id === heroConfig.photoId);

  if (!image) {
    throw new Error("Hero image configuration does not match images-data.json");
  }

  return image;
}

/**
 * The photograph is laid out as a "cover" box (see `.rv-sig__layer` in
 * globals.css): as wide as the viewport, or as tall as it, whichever makes the
 * box larger. The `sizes` hint mirrors that, so the browser requests the
 * variant that matches the real box and never a narrower one.
 */
export function getHeroImageSizes(image: OptimizedImageData) {
  const ratio = image.width / image.height;
  return `max(100vw, ${(ratio * 100).toFixed(2)}vh)`;
}
