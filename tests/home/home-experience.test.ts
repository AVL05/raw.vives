import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import { homeCuration } from "../../lib/home/curation";
import {
  getHomeSectionPosition,
  homeExperienceConfig,
  orderHomeSeries,
  validateHomeExperience,
} from "../../lib/home/experience";
import { getPublishedSeries, getUnassignedPhotoIds } from "../../lib/series/selectors";

test("home experience keeps the required editorial order without redundant sections", () => {
  assert.deepEqual(validateHomeExperience(homeCuration), []);
  assert.deepEqual(homeExperienceConfig.sectionOrder, [
    "hero",
    "identity",
    "selectedWork",
    "series",
    "archive",
    "author",
    "contact",
    "closing",
  ]);
  assert.equal(new Set(homeExperienceConfig.sectionOrder).size, homeExperienceConfig.sectionOrder.length);
  assert.ok(!(homeExperienceConfig.sectionOrder as readonly string[]).includes("visualChapters"));
  assert.ok(!(homeExperienceConfig.sectionOrder as readonly string[]).includes("featuredStory"));
  assert.equal(homeExperienceConfig.showArchivePreview, true);
  assert.deepEqual(getHomeSectionPosition("series"), { current: 4, total: 8 });
});

test("Selected Work is limited to four photographs outside published series", () => {
  assert.equal(homeExperienceConfig.selectedWorkLimit, 4);
  assert.equal(homeCuration.selectedPhotoIds.length, 4);
  assert.deepEqual(getUnassignedPhotoIds(homeCuration.selectedPhotoIds), homeCuration.selectedPhotoIds);
});

test("all three public series remain visible with the configured lead series first", () => {
  const ordered = orderHomeSeries(getPublishedSeries());
  assert.equal(ordered.length, 3);
  assert.equal(ordered[0]?.id, homeExperienceConfig.featuredSeriesId);
  assert.deepEqual(new Set(ordered.map((series) => series.id)), new Set(getPublishedSeries().map((series) => series.id)));
});

test("Spanish and English calls to action describe their destination", () => {
  assert.equal(es.hero.cta, "Explorar el archivo");
  assert.equal(en.hero.cta, "Explore the archive");
  assert.equal(es.home.series.cta, "Ver todas las series");
  assert.equal(en.home.series.cta, "View all series");
  assert.equal(es.home.expansive.cta, "Abrir fotografía");
  assert.equal(en.home.expansive.cta, "Open photograph");
});

test("public microcopy stays concise and localized", () => {
  const navigation = readFileSync("components/navigation.tsx", "utf8");
  const footer = readFileSync("components/footer.tsx", "utf8");
  const intro = readFileSync("components/intro/intro-metadata.tsx", "utf8");
  const contact = readFileSync("components/contact.tsx", "utf8");
  const privacy = readFileSync("app/[locale]/privacidad/page.tsx", "utf8");

  assert.equal(es.home.featured.label, "Fotografía destacada");
  assert.equal(en.home.featured.label, "Featured photograph");
  assert.match(es.hero.description, /afición/);
  assert.match(en.hero.description, /hobby/);
  assert.match(es.about.role, /^Narrativa visual$/);
  assert.match(en.about.role, /^Visual storytelling$/);
  assert.ok(es.home.selected.description.length < 140);
  assert.ok(en.home.selected.description.length < 140);
  assert.notEqual(es.home.selected.description, en.home.selected.description);
  assert.equal(es.gallery.items, "fotografías");
  assert.equal(es.gallery.view_grid, "Vista de cuadrícula");
  assert.equal(es.seo.title, "raw.vives | Archivo visual");
  assert.equal(es.gallery.endDescription, "Una colección abierta a nuevas escenas.");
  assert.equal(en.gallery.endDescription, "A collection open to new scenes.");
  assert.equal(es.photoDetail.openImage, "Abrir imagen");
  assert.equal(es.photoDetail.keyboardHelp, "← → Navegar entre fotografías");
  assert.equal(es.series.progressLabel, "Progreso de la serie");
  assert.doesNotMatch(contact, /raw\.vives \/ Contact<\/p>/);
  assert.match(contact, /<h2[^>]*>\{dictionary\.title\}<\/h2>/);
  assert.match(privacy, /raw\.vives \/ \{spanish \? "Privacidad" : "Privacy"\}/);
  assert.match(navigation, /Ver en inglés/);
  assert.match(navigation, /View in Spanish/);
  assert.match(footer, /Archivo visual de Alex Vicente/);
  assert.match(intro, /FOTOGRAMA/);
  assert.match(intro, /ACTIVA/);
});

test("primary home anchors and public destinations remain available", () => {
  const homePage = readFileSync("app/[locale]/page.tsx", "utf8");
  const navigation = readFileSync("components/navigation.tsx", "utf8");
  const footer = readFileSync("components/footer.tsx", "utf8");
  const chapters = readFileSync("components/home/home-chapters.tsx", "utf8");

  for (const anchor of ["#about", "#contact"]) {
    assert.match(`${homePage}\n${navigation}\n${footer}`, new RegExp(anchor));
  }
  assert.match(footer, /archivePageHref\(currentLocale\)/);
  // The act anchors the navigation, the hero and the return links point at.
  assert.match(readFileSync("components/home/home-archive.tsx", "utf8"), /id="gallery"/);
  assert.match(readFileSync("components/home/home-journey.tsx", "utf8"), /id="selected-work"/);
  assert.match(readFileSync("components/home/home-chapters.tsx", "utf8"), /id="series"/);
  assert.match(readFileSync("components/home/home-identity.tsx", "utf8"), /id="identity"/);
  assert.match(readFileSync("components/home/home-author.tsx", "utf8"), /id="about"/);
  assert.match(chapters, /\`\/\$\{locale\}\/series\`/);
  assert.doesNotMatch(navigation.match(/const items = \[[\s\S]*?\];/)?.[0] ?? "", /dictionary\.policies/);
  assert.match(footer, /dictionary\.policies/);
  assert.match(footer, /dictionary\.privacy/);
});

test("route prefetch stays predictive instead of expanding across every card", () => {
  assert.equal(homeExperienceConfig.prefetch.featuredSeries, true);
  assert.equal(homeExperienceConfig.prefetch.secondarySeries, false);
  assert.equal(homeExperienceConfig.prefetch.selectedWork, false);
  assert.equal(homeExperienceConfig.prefetch.archiveItems, false);

  const archiveItem = readFileSync("components/archive/archive-item.tsx", "utf8");
  const photoLink = readFileSync("components/home/home-photo-link.tsx", "utf8");
  const seriesFrame = readFileSync("components/series/chapter-frame.tsx", "utf8");
  assert.match(archiveItem, /prefetch=\{homeExperienceConfig\.prefetch\.archiveItems\}/);
  assert.match(photoLink, /prefetch=\{false\}/);
  assert.match(seriesFrame, /prefetch=\{false\}/);
});
