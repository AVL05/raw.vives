import { photos } from "@/lib/gallery-data";
import { homeCuration } from "@/lib/home/curation";
import { getNarrativePhotos, type NarrativePhoto } from "@/lib/home/selectors";
import { getPublishedSeries } from "@/lib/series/selectors";
import type { Locale } from "@/types/dictionary";
import type { ImagesData } from "@/types/photo";

// Beyond the Frame · the six acts of the home.
//
//   I   The Arrival   hero (lib/hero, components/hero)         photo 53
//   II  The Identity  typographic pause                        photos 60, 61
//   III The Journey   five scenes, alternating scale           photos 54 62 35 56 59
//   IV  The Chapters  the published series (lib/series)        series covers + frames
//   V   The Archive   a representative light table             20 frames
//   VI  The Author    author, contact, closing frame           photo 66
//
// This file is the curatorial source of truth for acts II, III, V and VI.
// The hero keeps `homeCuration.heroPhotoId`, and the legacy curation in
// ./curation.ts still feeds /work and the related-photo logic; neither is
// reopened here. Act IV reads the series config. Components consume the
// resolved data; they never pick photographs themselves.

export const journeyCompositions = [
  "framed",
  "vertical",
  "intimate",
  "monumental",
  "nocturne",
] as const;

export type JourneyComposition = (typeof journeyCompositions)[number];

export type JourneyStep = {
  photoId: number;
  composition: JourneyComposition;
};

export type ChapterComposition = "strip" | "mosaic" | "intimate";

export const homeActs = {
  identity: {
    // Tall plate: a bell tower holding its own hour, the idea of stopping.
    portraitPhotoId: 60,
    // Small crop set inside the headline: two horses standing still together.
    insetPhotoId: 61,
  },
  // The approved prototype sequence: a path, a vertical, a small honest print,
  // the one frame that breaks its border, and a night that closes the act.
  journey: [
    { photoId: 54, composition: "framed" },
    { photoId: 62, composition: "vertical" },
    { photoId: 35, composition: "intimate" },
    { photoId: 56, composition: "monumental" },
    { photoId: 59, composition: "nocturne" },
  ],
  // Twenty of the archive's frames, none of them used elsewhere on the home,
  // covering every category. The full archive stays on /archive.
  archive: {
    photoIds: [1, 3, 6, 7, 13, 23, 31, 37, 41, 43, 44, 48, 49, 52, 55, 57, 63, 64, 65, 67],
  },
  closing: {
    photoId: 66,
  },
  // Compositions of the chapters by series id. A series without an entry
  // cycles through the three compositions in published order.
  chapters: {
    "porto-river-night": "strip",
    "atlantic-stone": "mosaic",
    "small-encounters": "intimate",
  } as Record<string, ChapterComposition>,
} as const satisfies {
  identity: { portraitPhotoId: number; insetPhotoId: number };
  journey: readonly JourneyStep[];
  archive: { photoIds: readonly number[] };
  closing: { photoId: number };
  chapters: Record<string, ChapterComposition>;
};

export const chapterCompositionCycle: readonly ChapterComposition[] = ["strip", "mosaic", "intimate"];

export function getChapterComposition(seriesId: string, index: number): ChapterComposition {
  return (homeActs.chapters as Record<string, ChapterComposition>)[seriesId]
    ?? chapterCompositionCycle[index % chapterCompositionCycle.length];
}

type ActSection = { name: string; ids: readonly number[] };

function getActSections(): ActSection[] {
  return [
    { name: "hero", ids: [homeCuration.heroPhotoId] },
    { name: "identity", ids: [homeActs.identity.portraitPhotoId, homeActs.identity.insetPhotoId] },
    { name: "journey", ids: homeActs.journey.map((step) => step.photoId) },
    { name: "archive", ids: homeActs.archive.photoIds },
    { name: "closing", ids: [homeActs.closing.photoId] },
  ];
}

export function validateHomeActs(imagesData?: ImagesData): string[] {
  const errors: string[] = [];
  const catalogIds = new Set(photos.map((photo) => photo.id));
  const imageIds = new Set(imagesData?.images.map((image) => Number(image.id)) ?? []);
  const seriesIds = new Set(getPublishedSeries().flatMap((series) => [...series.photoIds] as number[]));
  const sections = getActSections();

  for (const section of sections) {
    for (const id of new Set(section.ids.filter((value, index) => section.ids.indexOf(value) !== index))) {
      errors.push(`photo-${id} está duplicada dentro de ${section.name}.`);
    }
    for (const id of section.ids) {
      if (!catalogIds.has(id)) errors.push(`${section.name} usa photo-${id}, ausente en el catálogo.`);
      if (imagesData && !imageIds.has(id)) errors.push(`${section.name} usa photo-${id}, ausente en images-data.json.`);
      if (section.name !== "hero" && seriesIds.has(id)) {
        errors.push(`${section.name} usa photo-${id}, que pertenece a una serie publicada y ya tiene su capítulo.`);
      }
    }
  }

  const appearances = new Map<number, string[]>();
  for (const section of sections) {
    for (const id of new Set(section.ids)) appearances.set(id, [...(appearances.get(id) ?? []), section.name]);
  }
  for (const [id, usedBy] of appearances) {
    if (usedBy.length > 1) errors.push([`photo-${id} aparece en:`, ...usedBy.map((name) => `- ${name}`), "", "Máximo permitido en las actas de la home: 1"].join("\n"));
  }

  if (homeActs.journey.length < 3 || homeActs.journey.length > 6) {
    errors.push("El recorrido debe tener entre tres y seis escenas.");
  }
  for (const step of homeActs.journey) {
    if (!journeyCompositions.includes(step.composition)) errors.push(`Composición desconocida en photo-${step.photoId}: ${step.composition}.`);
  }
  const compositions = homeActs.journey.map((step) => step.composition);
  if (new Set(compositions).size !== compositions.length) {
    errors.push("El recorrido no repite composición: cada escena cambia de escala o de encuadre.");
  }

  const categories = new Set(homeActs.archive.photoIds.map((id) => photos.find((photo) => photo.id === id)?.category));
  if (categories.size < 6) errors.push("La mesa de luz debe representar las seis categorías del archivo.");

  return errors;
}

export function assertValidHomeActs(imagesData?: ImagesData) {
  const errors = validateHomeActs(imagesData);
  if (errors.length > 0) throw new Error(`Configuración de actos de la home inválida:\n\n${errors.join("\n\n")}`);
}

export type HomeActsData = {
  identity: { portrait: NarrativePhoto; inset: NarrativePhoto };
  journey: Array<{ photo: NarrativePhoto; composition: JourneyComposition }>;
  archive: { photos: NarrativePhoto[]; total: number };
  closing: NarrativePhoto;
};

export function getHomeActsData(imagesData: ImagesData, locale: Locale): HomeActsData {
  assertValidHomeActs(imagesData);
  const all = getNarrativePhotos(imagesData, locale);
  const byId = new Map(all.map((photo) => [photo.id, photo]));
  const get = (id: number) => {
    const photo = byId.get(id);
    if (!photo) throw new Error(`No hay fotografía para photo-${id}.`);
    return photo;
  };

  return {
    identity: { portrait: get(homeActs.identity.portraitPhotoId), inset: get(homeActs.identity.insetPhotoId) },
    journey: homeActs.journey.map((step) => ({ photo: get(step.photoId), composition: step.composition })),
    archive: { photos: homeActs.archive.photoIds.map(get), total: all.length },
    closing: get(homeActs.closing.photoId),
  };
}
