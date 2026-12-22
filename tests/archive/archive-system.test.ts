import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import imagesDataJson from "@/lib/images-data.json";
import { categories } from "@/lib/gallery-data";
import {
  buildArchivePhotos,
  getArchiveCategoryCounts,
  getArchiveSeriesCounts,
  getArchiveYearCounts,
  getVisibleArchiveCount,
  normalizeArchiveText,
  selectArchivePhotos,
} from "@/lib/archive/selectors";
import { composeArchive } from "@/lib/archive/composition";
import { archiveSeriesFilters } from "@/lib/archive/series";
import { defaultArchiveState } from "@/lib/archive/types";
import {
  getCategoryArchiveHref,
  parseArchiveSearch,
  serializeArchiveState,
} from "@/lib/archive/url";
import type { ImagesData } from "@/types/photo";

const photos = buildArchivePhotos(imagesDataJson as ImagesData);
const years = [...new Set(photos.map((photo) => photo.year))];

test("archive resolves the complete real catalog with unique optimized images", () => {
  assert.equal(photos.length, 46);
  assert.equal(new Set(photos.map((photo) => photo.id)).size, photos.length);
  assert.ok(photos.every((photo) => photo.width > 0 && photo.height > 0));
  assert.deepEqual(new Set(photos.map((photo) => photo.category)), new Set(categories.slice(1)));
});

test("archive URL parsing validates values and serialization removes defaults", () => {
  const state = parseArchiveSearch(
    "?category=fauna&year=2025&archive-series=small-encounters&q=niebla&sort=newest&page=2&motion-debug=1",
    categories,
    years,
  );
  assert.deepEqual(state, {
    category: "Fauna",
    year: "2025",
    series: "small-encounters",
    query: "niebla",
    sort: "newest",
    page: 2,
  });
  assert.equal(
    serializeArchiveState(state, "?motion-debug=1"),
    "?motion-debug=1&category=fauna&year=2025&archive-series=small-encounters&q=niebla&sort=newest&page=2",
  );
  assert.equal(serializeArchiveState(defaultArchiveState), "");

  const invalid = parseArchiveSearch(
    "?category=unknown&year=2099&sort=popular&page=-5",
    categories,
    years,
  );
  assert.deepEqual(invalid, defaultArchiveState);
});

test("archive state keeps the section anchor of its host page", () => {
  const hook = readFileSync("hooks/use-archive-state.ts", "utf8");
  assert.match(hook, /useArchiveState\(years: readonly string\[\], anchor = "#gallery"\)/);
  assert.doesNotMatch(hook, /\$\{window\.location\.pathname\}\$\{search\}#gallery/);
  assert.match(
    readFileSync("components/archive/archive-page.tsx", "utf8"),
    /useArchiveState\(years, `#\$\{sectionId\}`\)/,
  );
});

test("category links remain localized and shareable without JavaScript", () => {
  assert.equal(getCategoryArchiveHref("es", "Meteorología"), "/es?category=meteorologia#gallery");
  assert.equal(getCategoryArchiveHref("en", "Personas"), "/en?category=retrato#gallery");
  assert.equal(getCategoryArchiveHref("es", "Urbano"), "/es?category=urbano#gallery");
});

test("architecture is reserved for structures and urban scenes use their own category", () => {
  assert.equal(photos.filter((photo) => photo.category === "Arquitectura").length, 5);
  assert.equal(photos.filter((photo) => photo.category === "Urbano").length, 9);
  assert.equal(photos.find((photo) => photo.id === 49)?.category, "Urbano");
  assert.equal(photos.find((photo) => photo.id === 27)?.category, "Personas");
});

test("search is accent and case insensitive across real searchable fields", () => {
  assert.equal(normalizeArchiveText("Meteorología"), "meteorologia");
  const byTitle = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    query: "TRIO EN LA NIEBLA",
  });
  assert.deepEqual(byTitle.map((photo) => photo.id), [1]);

  const byCategory = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    query: "meteorologia",
  });
  assert.equal(byCategory.length, 6);
});

test("filters combine and sorting preserves deterministic editorial fallbacks", () => {
  const filtered = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    category: "Urbano",
    year: "2024",
    sort: "title-asc",
  });
  assert.equal(filtered.length, 5);
  assert.deepEqual(
    filtered.map((photo) => photo.title),
    [...filtered.map((photo) => photo.title)].sort((a, b) =>
      a.localeCompare(b, "es", { sensitivity: "base" }),
    ),
  );

  const newest = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    sort: "newest",
  });
  assert.equal(newest[0]?.year, "2026");
  assert.equal(newest.at(-1)?.year, "2022");

  const porto = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    series: "porto-river-night",
  });
  assert.deepEqual(porto.map((photo) => photo.id), [19, 21, 24, 26, 27]);

  const unassigned = selectArchivePhotos(photos, {
    ...defaultArchiveState,
    series: "unassigned",
  });
  assert.equal(unassigned.length, 34);
});

test("facet counts are conditioned by the other active filters", () => {
  const state = { ...defaultArchiveState, year: "2024" };
  const categoryCounts = getArchiveCategoryCounts(photos, state, categories);
  assert.equal(categoryCounts.Todo, 11);
  assert.equal(categoryCounts.Arquitectura, 2);
  assert.equal(categoryCounts.Urbano, 5);

  const yearCounts = getArchiveYearCounts(
    photos,
    { ...defaultArchiveState, category: "Fauna" },
    years,
  );
  assert.equal(yearCounts["2023"], 1);
  assert.equal(yearCounts["2025"], 5);

  const seriesCounts = getArchiveSeriesCounts(
    photos,
    defaultArchiveState,
    archiveSeriesFilters,
  );
  assert.equal(seriesCounts.all, 46);
  assert.equal(seriesCounts["porto-river-night"], 5);
  assert.equal(seriesCounts["atlantic-stone"], 4);
  assert.equal(seriesCounts["small-encounters"], 3);
  assert.equal(seriesCounts.unassigned, 34);
});

test("progressive loading and editorial variants are bounded and stable", () => {
  assert.equal(getVisibleArchiveCount(1, 30), 12);
  assert.equal(getVisibleArchiveCount(2, 30), 20);
  assert.equal(getVisibleArchiveCount(4, 30), 30);
  assert.equal(getVisibleArchiveCount(1, 3), 3);
});

test("the composition keeps the order, fits any selection and never rearranges what is loaded", () => {
  const selections = [
    photos,
    selectArchivePhotos(photos, { ...defaultArchiveState, sort: "newest" }),
    ...categories.map((category) => selectArchivePhotos(photos, { ...defaultArchiveState, category })),
    [...photos, ...photos, ...photos],
    photos.slice(0, 1),
    [],
  ];
  for (const selection of selections) {
    const spreads = composeArchive(selection);
    assert.deepEqual(spreads.flatMap(({ items }) => items.map(({ photo }) => photo.id)), selection.map(({ id }) => id));
    for (const { variant, items } of spreads) {
      for (const { placement } of items) assert.ok(placement.start >= 1 && placement.start + placement.span <= 13);
      if (variant === "lead") assert.ok(items[0]!.photo.width >= 1800);
      if (variant === "duo") assert.ok(items[0]!.placement.start + items[0]!.placement.span <= items[1]!.placement.start);
    }
    // Two spreads of the same kind that weigh the most never touch.
    assert.ok(spreads.every(({ variant }, index) => variant !== "lead" || spreads[index - 1]?.variant !== "lead"));

    for (const page of [1, 2, 3]) {
      const loaded = composeArchive(selection.slice(0, getVisibleArchiveCount(page, selection.length)));
      assert.deepEqual(loaded, spreads.slice(0, loaded.length));
    }
  }
  assert.ok(new Set(composeArchive(photos).map(({ variant }) => variant)).size === 4);
});
