import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import { photos } from "../../lib/gallery-data";
import {
  chapterCompositionCycle,
  getChapterComposition,
  getHomeActsData,
  homeActs,
  journeyCompositions,
  validateHomeActs,
} from "../../lib/home/acts";
import { homeCuration } from "../../lib/home/curation";
import { homeExperienceConfig } from "../../lib/home/experience";
import imagesDataJson from "../../lib/images-data.json";
import { getPublishedSeries } from "../../lib/series/selectors";
import type { ImagesData } from "../../types/photo";

const imagesData = imagesDataJson as ImagesData;
const css = readFileSync("app/home-acts.css", "utf8");

test("the acts of the home are valid, exclusive and outside the published series", () => {
  assert.deepEqual(validateHomeActs(imagesData), []);
  const ids = [
    homeCuration.heroPhotoId,
    homeActs.identity.portraitPhotoId,
    homeActs.identity.insetPhotoId,
    ...homeActs.journey.map((step) => step.photoId),
    ...homeActs.archive.photoIds,
    homeActs.closing.photoId,
  ];
  assert.equal(new Set(ids).size, ids.length);
  const inSeries = new Set(getPublishedSeries().flatMap((series) => [...series.photoIds] as number[]));
  assert.ok(ids.filter((id) => id !== homeCuration.heroPhotoId).every((id) => !inSeries.has(id)));
});

test("the journey has five scenes and each one changes composition", () => {
  assert.equal(homeActs.journey.length, 5);
  assert.deepEqual(homeActs.journey.map((step) => step.composition), [...journeyCompositions]);
  // The journey title promises "five images": keep the copy and the data in step.
  assert.match(es.home.acts.journey.title, /^Cinco/);
  assert.match(en.home.acts.journey.title, /^Five/);
});

test("the light table is a selection, not the catalogue, and covers every category", () => {
  const selected = homeActs.archive.photoIds.map((id) => photos.find((photo) => photo.id === id)!);
  assert.ok(selected.length < photos.length / 2);
  assert.equal(new Set(selected.map((photo) => photo.category)).size, 6);
});

test("the chapters title matches the number of published series and compositions never run out", () => {
  assert.equal(getPublishedSeries().length, 3);
  assert.match(es.home.acts.chapters.title, /^Tres/);
  assert.match(en.home.acts.chapters.title, /^Three/);
  assert.equal(getChapterComposition("porto-river-night", 0), "strip");
  assert.equal(getChapterComposition("atlantic-stone", 1), "mosaic");
  assert.equal(getChapterComposition("small-encounters", 2), "intimate");
  assert.equal(getChapterComposition("a-future-series", 4), chapterCompositionCycle[1]);
});

test("acts resolve to localized photographs with their reserved dimensions", () => {
  const spanish = getHomeActsData(imagesData, "es");
  const english = getHomeActsData(imagesData, "en");
  assert.equal(spanish.journey.length, english.journey.length);
  assert.equal(spanish.archive.total, 46);
  for (const { photo } of spanish.journey) {
    assert.ok(photo.width > 0 && photo.height > 0);
    assert.ok(photo.alt.length > 0);
  }
  assert.notEqual(spanish.identity.portrait.alt, english.identity.portrait.alt);
  assert.notEqual(spanish.closing.title, english.closing.title);
});

test("the small source is never shown above its own size", () => {
  const intimate = getHomeActsData(imagesData, "es").journey.find((step) => step.composition === "intimate")!;
  assert.ok(intimate.photo.width <= 600, "the intimate scene is the honest-scale print");
  assert.match(css, /\.rv-act-photo \{[^}]*max-width: var\(--native\)/);
  assert.match(css, /\.rv-scene\[data-composition="intimate"\] \.rv-scene__link \{[^}]*var\(--native\)/);
});

test("home act copy exists in Spanish and English with the same shape", () => {
  assert.deepEqual(Object.keys(es.home.acts), Object.keys(en.home.acts));
  for (const key of Object.keys(es.home.acts) as Array<keyof typeof es.home.acts>) {
    assert.deepEqual(Object.keys(es.home.acts[key]), Object.keys(en.home.acts[key]));
  }
  assert.match(es.home.acts.journey.nativeNote, /\{width\}.*\{height\}/);
  assert.match(en.home.acts.journey.nativeNote, /\{width\}.*\{height\}/);
});

test("every act of the order is mounted and exposes its connection points", () => {
  const acts = readFileSync("components/home/home-acts.tsx", "utf8");
  for (const section of homeExperienceConfig.sectionOrder.filter((name) => name !== "hero")) {
    assert.match(acts, new RegExp(`section === "${section}"`), section);
  }
  for (const [file, act] of [
    ["home-identity", "identity"],
    ["home-journey", "journey"],
    ["home-chapters", "chapters"],
    ["home-archive", "archive"],
    ["home-author", "author"],
    ["home-closing", "closing"],
  ]) {
    assert.match(readFileSync(`components/home/${file}.tsx`, "utf8"), new RegExp(`data-act="${act}"`), act);
  }
  assert.match(readFileSync("components/hero/hero-section.tsx", "utf8"), /data-act="arrival"/);
  assert.match(readFileSync("components/home/act-photo.tsx", "utf8"), /data-photo-plane/);
  assert.match(readFileSync("components/home/home-journey.tsx", "utf8"), /data-journey-focus/);
});

test("the acts keep the progressive-enhancement contract", () => {
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
  // Server components: only the link, the reveal wrapper and the form are client code.
  for (const file of ["act-photo", "act-header", "home-identity", "home-journey", "home-chapters", "home-archive", "home-author", "home-closing", "home-acts"]) {
    assert.doesNotMatch(readFileSync(`components/home/${file}.tsx`, "utf8"), /^"use client"/, file);
  }
});
