import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file: string) => readFileSync(file, "utf8");

test("series reels never request a full (true) prefetch, which static export cannot serve", () => {
  const reel = read("components/series/series-reel.tsx");
  assert.match(reel, /prefetch=\{prefetch \? undefined : false\}/);
  assert.doesNotMatch(reel, /prefetch=\{prefetch\}/);
  for (const file of [
    "components/home/home-chapters.tsx",
    "components/series/series-index-page.tsx",
    "components/series/chapter-frame.tsx",
    "components/series/chapter-closing.tsx",
  ]) assert.doesNotMatch(read(file), /prefetch=\{true\}/);
});

test("home realigns a #hash target and restores the photograph a visitor returns from", () => {
  const restore = read("components/home/home-return-restore.tsx");
  assert.match(restore, /window\.location\.hash/);
  assert.match(restore, /scrollIntoView\(\{ block: "start", behavior: "instant" \}\)/);
  assert.match(restore, /readPhotoReturn\(locale\)/);
  assert.match(restore, /link\.focus\(\{ preventScroll: true \}\)/);
});
