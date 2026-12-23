import type { OptimizedImageData } from "@/types/photo";

/**
 * The photograph is laid out as a "cover" box (see `.rv-sig__layer` in
 * globals.css): as wide as the viewport, or as tall as it, whichever makes the
 * box larger. The `sizes` hint mirrors that, so the browser requests the
 * variant that matches the real box and never a narrower one.
 */
export function getHeroImageSizes(image: Pick<OptimizedImageData, "width" | "height">) {
  const ratio = image.width / image.height;
  return `max(100vw, ${(ratio * 100).toFixed(2)}vh)`;
}
