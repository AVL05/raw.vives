import assert from "node:assert/strict";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import imagesDataJson from "../../lib/images-data.json";
import { getHeroImage, getHeroImageSizes, heroConfig } from "../../lib/hero/config";
import { getHeroSignatureFrame, heroSignatureTuning } from "../../lib/hero/signature";
import { homeCuration } from "../../lib/home/curation";
import type { ImagesData } from "../../types/photo";

test("hero is photograph 53, resolved from the home curation to the full local variant", () => {
  const image = getHeroImage(imagesDataJson as ImagesData);

  assert.equal(heroConfig.photoId, String(homeCuration.heroPhotoId));
  assert.equal(image.id, "53");
  assert.match(image.src, /^\/photos\/optimized\/original\/53\.webp$/);
  assert.ok(image.blurDataURL?.startsWith("data:image/"));
  // The full-bleed hero needs the 2400 px variant; there is no larger source.
  assert.ok(image.width >= 2400);
});

test("hero image sizes follow the cover box, not only the viewport width", () => {
  const image = getHeroImage(imagesDataJson as ImagesData);
  assert.equal(getHeroImageSizes(image), "max(100vw, 150.00vh)");
});

test("hero signature frame starts at rest and ends veiled", () => {
  const start = getHeroSignatureFrame(0);
  assert.deepEqual(start, { zoom: 1, wordShift: 0, veil: 0, copyOpacity: 1, copyShift: -0 });

  const end = getHeroSignatureFrame(1);
  assert.ok(Math.abs(end.zoom - (1 + heroSignatureTuning.zoom)) < 1e-9);
  assert.equal(end.wordShift, heroSignatureTuning.wordSink);
  assert.equal(end.veil, 1);
  assert.equal(end.copyOpacity, 0);
});

test("hero signature frame is monotonic and clamps out-of-range progress", () => {
  let previous = getHeroSignatureFrame(0);
  for (let step = 1; step <= 100; step += 1) {
    const frame = getHeroSignatureFrame(step / 100);
    assert.ok(frame.zoom >= previous.zoom);
    assert.ok(frame.wordShift >= previous.wordShift);
    assert.ok(frame.veil >= previous.veil);
    assert.ok(frame.copyOpacity <= previous.copyOpacity);
    previous = frame;
  }
  assert.deepEqual(getHeroSignatureFrame(-3), getHeroSignatureFrame(0));
  assert.deepEqual(getHeroSignatureFrame(7), getHeroSignatureFrame(1));
});

test("hero translations expose equivalent accessible content", () => {
  const keys = [
    "title",
    "titleLineOne",
    "titleLineTwo",
    "eyebrow",
    "cta",
    "scroll",
    "photographs",
    "location",
    "imageAlt",
    "description",
    "byline",
    "openPhoto",
    "imageError",
  ] as const;

  for (const key of keys) {
    assert.equal(typeof es.hero[key], "string");
    assert.equal(typeof en.hero[key], "string");
    assert.ok(es.hero[key].length > 0);
    assert.ok(en.hero[key].length > 0);
  }

  assert.match(es.hero.description, /afición/);
  assert.match(en.hero.description, /hobby/);
});
