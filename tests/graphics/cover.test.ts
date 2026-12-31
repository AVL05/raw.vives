import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getCoverTransform } from "../../lib/graphics/cover";

test("cover transform reproduces object-fit cover without invalid arithmetic", () => {
  assert.deepEqual(getCoverTransform(100, 100, 0, 100), { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 });
  const landscape = getCoverTransform(1000, 1000, 1500, 1000);
  assert.ok(Math.abs(landscape.scaleX - 2 / 3) < 0.00001);
  assert.equal(landscape.scaleY, 1);
  assert.ok(Math.abs(landscape.offsetX - 1 / 6) < 0.00001);
  const portrait = getCoverTransform(1500, 1000, 1000, 1500);
  assert.equal(portrait.scaleX, 1);
  assert.ok(Math.abs(portrait.scaleY - 4 / 9) < 0.00001);
});

test("the graphics layer is plain WebGL 2, with no 3D library behind it", () => {
  const { dependencies, devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal("three" in { ...dependencies, ...devDependencies }, false);
  assert.match(readFileSync("lib/graphics/depth/renderer.ts", "utf8"), /webgl2/);
});
