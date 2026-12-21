import type { PhotoCategory } from "@/types/photo";

export type HomeChapterCategory = Exclude<PhotoCategory, "Virtual">;

export type HomeCuration = {
  heroPhotoId: number;
  featuredPhotoId: number;
  expansivePhotoId: number;
  chapterPhotoIds: Record<HomeChapterCategory, number>;
  selectedPhotoIds: readonly number[];
};

export const homeChapterOrder = [
  "Fauna",
  "Arquitectura",
  "Urbano",
  "Paisaje",
  "Personas",
  "Meteorología",
] as const satisfies readonly HomeChapterCategory[];

export const homeCuration = {
  heroPhotoId: 53,
  featuredPhotoId: 46,
  expansivePhotoId: 52,
  chapterPhotoIds: {
    Fauna: 7,
    Arquitectura: 51,
    Urbano: 50,
    Paisaje: 30,
    Personas: 44,
    Meteorología: 41,
  },
  selectedPhotoIds: [1, 35, 37, 49],
} as const satisfies HomeCuration;

export const homeImageFallbackSrc = "/photos/optimized/800/1.webp";

export const alternateHomeCuration = {
  heroPhotoId: 52,
  featuredPhotoId: 17,
  expansivePhotoId: 41,
  chapterPhotoIds: {
    Fauna: 1,
    Arquitectura: 6,
    Urbano: 21,
    Paisaje: 30,
    Personas: 46,
    Meteorología: 3,
  },
  selectedPhotoIds: [7, 13, 44, 49],
} as const satisfies HomeCuration;

export function getHomeNarrativePhotoIds(curation: HomeCuration = homeCuration) {
  return [
    curation.featuredPhotoId,
    curation.expansivePhotoId,
    ...homeChapterOrder.map((category) => curation.chapterPhotoIds[category]),
    ...curation.selectedPhotoIds,
  ] as const;
}
