import type { ChapterOpening, PhotoSeries } from "@/lib/series/types";

// Beyond the Frame · The Chapters (Fase 04B). Every series page shares the same
// parts; what makes each one its own is decided here, from the photographs:
//
//   take       one landscape            a wide shot, alternating sides
//   monolith   one portrait             as tall as the window
//   print      one squarish frame       small, with air around it
//   panorama   several landscapes       joined edge to edge as one long frame
//   scale      a portrait and another   the tall one at full height, the other small
//   flight     several squarish frames  a diagonal of small prints
//
// A block added to lib/series/config.ts gets its composition from this file:
// no page has to be rebuilt.

export type SceneComposition = "take" | "monolith" | "print" | "panorama" | "scale" | "flight";

type Shape = { width: number; height: number };

export const DEFAULT_LIGHT = "#080808";

const shapeOf = ({ width, height }: Shape) => {
  const ratio = width / height;
  return ratio >= 1.2 ? "landscape" : ratio <= 0.85 ? "portrait" : "square";
};

export function composeScene(photos: readonly Shape[]): SceneComposition {
  const shapes = photos.map(shapeOf);
  if (shapes.length === 1) return ({ landscape: "take", portrait: "monolith", square: "print" } as const)[shapes[0]];
  if (shapes.every((shape) => shape === "landscape")) return "panorama";
  return shapes.includes("portrait") ? "scale" : "flight";
}

export function getChapterOpening(series: Pick<PhotoSeries, "opening">, cover: Shape): ChapterOpening {
  return series.opening ?? ({ landscape: "projection", portrait: "monument", square: "encounter" } as const)[shapeOf(cover)];
}

/** Index of the photograph that gives the scale of a `scale` scene. */
export function tallestIndex(photos: readonly Shape[]) {
  return photos.reduce((best, photo, index) =>
    photo.width / photo.height < photos[best].width / photos[best].height ? index : best, 0);
}

/** Two lines for the opening: after the comma, or at the space nearest the middle. */
export function splitChapterTitle(title: string): readonly string[] {
  const comma = title.indexOf(", ");
  if (comma > 0) return [title.slice(0, comma + 1), title.slice(comma + 2)];
  const spaces = [...title.matchAll(/ /g)].map((match) => match.index);
  if (!spaces.length) return [title];
  const middle = title.length / 2;
  const cut = spaces.reduce((best, at) => (Math.abs(at - middle) < Math.abs(best - middle) ? at : best));
  return [title.slice(0, cut), title.slice(cut + 1)];
}
