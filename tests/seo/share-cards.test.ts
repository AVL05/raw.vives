import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";
import { photos } from "../../lib/gallery-data";
import { getPublishedSeries } from "../../lib/series/selectors";
import { archiveShareCard, homeShareCard, photoShareCard, seriesIndexShareCard, seriesShareCard, shareCardSize } from "../../lib/share-cards";

test("every shared page has its card, and no card is left over", async () => {
  const urls = new Set([
    homeShareCard("es").url,
    archiveShareCard("es").url,
    seriesIndexShareCard("es").url,
    ...photos.map(({ id }) => photoShareCard(id, "").url),
    ...getPublishedSeries().map(({ slug }) => seriesShareCard(slug, "").url),
  ]);
  assert.deepEqual(readdirSync("public/og").sort(), [...urls].map((url) => url.replace("/og/", "")).sort());
  for (const url of urls) {
    const { width, height, format } = await sharp(`public${url}`).metadata();
    assert.deepEqual({ width, height, format }, { ...shareCardSize, format: "jpeg" }, url);
  }
});
