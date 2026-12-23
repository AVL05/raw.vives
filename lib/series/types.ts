import type { Locale } from "@/types/dictionary";

export type LocalizedText = Record<Locale, string>;

export type SeriesEditorialBlock = {
  layout: "single" | "diptych";
  photoIds: readonly number[];
  /** Ground of the page while this block is on screen: a dark tone taken from its photographs. */
  light?: string;
};

/** How a series opens. See components/series/chapter-opening.tsx. */
export type ChapterOpening = "projection" | "monument" | "encounter";

export type PhotoSeries = {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  coverPhotoId: number;
  photoIds: readonly number[];
  period?: string;
  location?: LocalizedText;
  criterion: "confirmed-location" | "editorial-affinity";
  status: "published" | "draft";
  blocks: readonly SeriesEditorialBlock[];
  /** Without it, the shape of the cover decides (lib/series/chapters.ts). */
  opening?: ChapterOpening;
};

export type LocalizedPhotoSeries = Omit<
  PhotoSeries,
  "title" | "description" | "location"
> & {
  title: string;
  description: string;
  location?: string;
};
