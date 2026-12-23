import type { ImagesData } from "@/types/photo";

/**
 * Removes pipeline-only metadata before data crosses a Server/Client boundary.
 * Runtime image rendering does not consume source aliases, variant paths
 * (lib/image-loader.ts derives them), placeholder alt texts or histograms.
 */
export function getClientImagesData(imagesData: ImagesData): ImagesData {
  return {
    images: imagesData.images.map((image) => ({
      id: image.id,
      src: image.src,
      width: image.width,
      height: image.height,
      blurDataURL: image.blurDataURL,
      ...(image.exif && Object.keys(image.exif).length > 0 ? { exif: image.exif } : {}),
    })),
  };
}
