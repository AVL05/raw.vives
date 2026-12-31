import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import en from "../../dictionaries/en.json";
import es from "../../dictionaries/es.json";
import imagesDataJson from "../../lib/images-data.json";
import { getHeroImage, heroConfig } from "../../lib/hero/config";
import { getHeroImageSizes } from "../../lib/hero/sizes";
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

function extractEarlyRevealScript() {
  const source = readFileSync("components/hero/hero-early-reveal.tsx", "utf8");
  const match = source.match(/HERO_EARLY_REVEAL_SCRIPT = `([\s\S]*?)`;/);
  assert.ok(match, "early reveal script not found");
  return match[1];
}

async function runEarlyReveal({ baseOk = true, occluderOk = true, filter = "url(#rv-sig-silhouette)", supports = true }) {
  const dataset: Record<string, string> = { stage: "loading", occlusion: "pending" };
  const image = (ok: boolean) => ({ complete: true, naturalWidth: ok ? 1800 : 0, addEventListener() {} });
  const base = image(baseOk);
  const occluder = image(occluderOk);
  const hero = {
    dataset,
    querySelector: (selector: string) => (selector.includes("--base") ? base : selector.includes("--front") ? occluder : null),
  };
  const scope = globalThis as Record<string, unknown>;
  const previous = { document: scope.document, window: scope.window, CSS: scope.CSS, getComputedStyle: scope.getComputedStyle, setTimeout: scope.setTimeout };
  scope.document = { getElementById: (id: string) => (id === "hero" ? hero : null) };
  scope.window = { CSS: { supports: () => supports } };
  scope.CSS = { supports: () => supports };
  scope.getComputedStyle = () => ({ filter });
  scope.setTimeout = () => 0;
  try {
    new Function(extractEarlyRevealScript())();
    await new Promise((resolve) => setImmediate(resolve));
    return { ...dataset };
  } finally {
    Object.assign(scope, previous);
  }
}

test("the wordmark sinks with the photograph, not with the window", () => {
  const css = readFileSync("app/globals.css", "utf8").replace(/\r\n/g, "\n");
  assert.match(css, /calc\(var\(--rv-sig-sink, 0\) \* var\(--rv-sig-bh\)\)/);
  assert.match(css, /calc\(var\(--rv-sig-sink, 0\) \* max\(var\(--rv-sig-bh\), 145svh\)\)/);
  assert.match(readFileSync("components/hero/use-hero-motion.ts", "utf8"), /setProperty\("--rv-sig-sink"/);
});

test("early reveal settles the same attributes as useHeroStage once the photograph has decoded", async () => {
  assert.deepEqual(await runEarlyReveal({}), { stage: "ready", occlusion: "on" });
  assert.deepEqual(await runEarlyReveal({ supports: false }), { stage: "ready", occlusion: "off" });
  assert.deepEqual(await runEarlyReveal({ filter: "none" }), { stage: "ready", occlusion: "off" });
  assert.deepEqual(await runEarlyReveal({ occluderOk: false }), { stage: "ready", occlusion: "off" });
  assert.deepEqual(await runEarlyReveal({ baseOk: false }), { stage: "failed", occlusion: "off" });
});

test("early reveal only references hooks the hero actually renders", () => {
  const script = extractEarlyRevealScript();
  const media = readFileSync("components/hero/hero-media.tsx", "utf8");
  const stage = readFileSync("components/hero/use-hero-stage.ts", "utf8");
  assert.ok(script.includes("rv-sig__layer--base") && media.includes("rv-sig__layer--base"));
  assert.ok(script.includes("rv-sig__layer--front") && media.includes("rv-sig__layer--front"));
  assert.ok(script.includes("#rv-sig-silhouette") && media.includes('id="rv-sig-silhouette"'));
  assert.ok(stage.includes("#rv-sig-silhouette"));
  assert.ok(stage.includes("OCCLUDER_GRACE_MS = 1500") && script.includes("1500"));
});

test("the occluding layer is removed from rendering, not just hidden, until the filter is confirmed", () => {
  const css = readFileSync("app/globals.css", "utf8").replace(/\r\n/g, "\n");
  // A hidden element still gets the colour matrix applied in Chromium, which turns
  // its transparent input into opaque black over the whole hero.
  assert.match(css, /\.rv-sig__layer--front \{[^}]*display: none;/);
  assert.doesNotMatch(css, /\.rv-sig__layer--front \{[^}]*visibility: hidden;/);
  assert.match(css, /\.rv-sig\[data-occlusion="on"\] \.rv-sig__layer--front \{\s*display: block;/);
});

test("the stage keeps a viewport-unit reserve for engines without container query units", () => {
  const css = readFileSync("app/globals.css", "utf8").replace(/\r\n/g, "\n");
  const reserve = css.match(/@supports not \(width: 1cqw\) \{([\s\S]*?)\n  \}\n\n  \/\* Entry choreography/);
  assert.ok(reserve, "container query unit reserve not found");
  assert.doesNotMatch(reserve[1], /cq[wh]/);
  for (const property of ["--rv-sig-fs", "--rv-sig-bw", "--rv-sig-bh", "left:", "top:"]) {
    assert.ok(reserve[1].includes(property), `reserve is missing ${property}`);
  }
});
