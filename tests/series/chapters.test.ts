import assert from "node:assert/strict";
import test from "node:test";
import { buildArchivePhotos } from "@/lib/archive/selectors";
import imagesDataJson from "@/lib/images-data.json";
import { composeScene, getChapterOpening, splitChapterTitle, tallestIndex } from "@/lib/series/chapters";
import { photoSeries as published } from "@/lib/series/config";
import { resolveSeriesCover } from "@/lib/series/selectors";
import type { PhotoSeries } from "@/lib/series/types";
import type { ImagesData } from "@/types/photo";

const photoSeries: readonly PhotoSeries[] = published;
const photos = buildArchivePhotos(imagesDataJson as ImagesData, "es");
const wide = { width: 1500, height: 1000 };
const tall = { width: 1000, height: 1500 };
const square = { width: 900, height: 900 };

test("the shape and number of the photographs compose a scene, whatever they are", () => {
  assert.deepEqual([[wide], [tall], [square]].map(composeScene), ["take", "monolith", "print"]);
  assert.equal(composeScene([wide, wide, wide]), "panorama");
  assert.equal(composeScene([square, tall]), "scale");
  assert.equal(composeScene([square, square, wide]), "flight");
  assert.equal(tallestIndex([square, tall, wide]), 1);
});

test("each published series has its own opening and its own sequence", () => {
  const signatures = photoSeries.map((series) => [
    getChapterOpening(series, resolveSeriesCover(series, photos)!),
    ...series.blocks.slice(1).map((block) => composeScene(block.photoIds.map((id) => photos.find((photo) => photo.id === id)!))),
  ].join(" "));
  assert.deepEqual(signatures, ["projection take panorama take", "monument scale monolith", "encounter flight"]);
});

test("a series without a declared opening takes the one its cover asks for", () => {
  assert.deepEqual([wide, tall, square].map((cover) => getChapterOpening({}, cover)), ["projection", "monument", "encounter"]);
});

test("titles split in two lines without losing a word", () => {
  assert.deepEqual(splitChapterTitle("Oporto, del río a la noche"), ["Oporto,", "del río a la noche"]);
  assert.deepEqual(splitChapterTitle("Pequeños encuentros"), ["Pequeños", "encuentros"]);
  assert.deepEqual(splitChapterTitle("Niebla"), ["Niebla"]);
  for (const { title } of photoSeries) for (const text of [title.es, title.en]) assert.equal(splitChapterTitle(text).join(" "), text);
});

test("captions and metadata stay readable on every light", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const { light } of photoSeries.flatMap((series) => series.blocks)) {
    assert.ok(light);
    // #b7b5ae, the quietest text of the page.
    assert.ok((luminance("#b7b5ae") + 0.05) / (luminance(light) + 0.05) >= 7, light);
  }
});
