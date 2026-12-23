import { homeCuration } from "@/lib/home/curation";
import { photos } from "@/lib/gallery-data";
import { getLocalizedPhotoContent } from "@/lib/photo-detail/content";
import type { Locale } from "@/types/dictionary";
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

export type HeroPhoto = {
  id: number;
  title: string;
  alt: string;
  year: string;
  image: Pick<OptimizedImageData, "src" | "width" | "height" | "blurDataURL">;
};

/** Everything the hero shows. Resolved on the server: the catalogue stays there. */
export function getHeroPhoto(imagesData: ImagesData, locale: Locale): HeroPhoto {
  const { src, width, height, blurDataURL } = getHeroImage(imagesData);
  const photo = photos.find((entry) => String(entry.id) === heroConfig.photoId);
  if (!photo) throw new Error("Hero photograph is not in the catalogue");
  const { title, alt } = getLocalizedPhotoContent(photo, locale);
  return { id: photo.id, title, alt, year: photo.year, image: { src, width, height, blurDataURL } };
}
