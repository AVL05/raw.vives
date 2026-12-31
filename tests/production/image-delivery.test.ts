import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import nextConfig from "../../next.config.mjs";
import imageLoader, { imageVariantWidths } from "../../lib/image-loader";
import imagesDataJson from "../../lib/images-data.json";
import { archivePrintSizes, archiveTableSizes, homeClosingSizes, homeMonumentalSizes, homeTableSizes } from "../../lib/images/sizes";
import { localizeExportedLanguage } from "../../scripts/normalize-static-export";

test("the browser is offered exactly the widths that exist as files", () => {
  const { imageSizes, deviceSizes } = nextConfig.images!;
  const offered = [...imageSizes!, ...deviceSizes!];
  assert.deepEqual(offered.slice(0, -1), [...imageVariantWidths]);
  for (const width of imageVariantWidths) {
    assert.equal(imageLoader({ src: "/photos/optimized/original/53.webp", width }), `/photos/optimized/${width}/53.webp`);
  }
  assert.equal(imageLoader({ src: "/photos/optimized/original/53.webp", width: offered.at(-1)! }), "/photos/optimized/original/53.webp");
  for (const { id } of imagesDataJson.images) {
    for (const width of offered) {
      const file = imageLoader({ src: `/photos/optimized/original/${id}.webp`, width });
      assert.ok(existsSync(join("public", file)), `${file} is missing: run pnpm optimize-images`);
    }
  }
});

test("a panorama asks for more width than a portrait in the same row", () => {
  const panorama = { width: 3000, height: 1000 };
  const portrait = { width: 1000, height: 1500 };
  assert.equal(archiveTableSizes(panorama), "(width < 768px) 198px, clamp(216px, 19.5vw, 339px)");
  assert.equal(homeTableSizes(portrait), "(width < 768px) 74px, clamp(56px, 6.3vw, 99px)");
  const strip = { variant: "strip", span: 12, drop: false } as const;
  assert.match(archivePrintSizes(panorama, strip, [panorama, portrait]), /min\(75\.3vw,/);
  assert.match(archivePrintSizes(portrait, strip, [panorama, portrait]), /min\(16\.7vw,/);
});

test("photographs cropped on a phone ask for the width they cover", () => {
  assert.equal(homeClosingSizes({ width: 1500, height: 1000 }), "max(100vw, min(138vh, 1488px))");
  assert.equal(homeMonumentalSizes, "(width < 900px) and (min-resolution: 2.5dppx) 124vw, (width < 900px) 188vw, 150vw");
});

test("English pages are exported as English, and only those", () => {
  const root = mkdtempSync(join(tmpdir(), "raw-vives-lang-"));
  try {
    mkdirSync(join(root, "en", "photo"), { recursive: true });
    const page = '<!DOCTYPE html><html data-x="1" lang="es" class="a"><body lang="es"></body></html>';
    for (const file of ["en.html", "es.html", "en/photo/1.html"]) writeFileSync(join(root, file), page);
    assert.equal(localizeExportedLanguage(root), 2);
    assert.equal(readFileSync(join(root, "en/photo/1.html"), "utf8"), page.replace('lang="es" class', 'lang="en" class'));
    assert.equal(readFileSync(join(root, "es.html"), "utf8"), page);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
