import assert from "node:assert/strict";
import test from "node:test";
import { getTechnicalData } from "@/lib/photo-detail/selectors";
import { clampView, FITTED, maxScale, swipeDirection, zoomAround } from "@/lib/photo-detail/zoom";

test("zoom stops where the file runs out of pixels", () => {
  assert.equal(maxScale(3840, 960), 4);
  assert.equal(maxScale(512, 512), 1);
  // a gain nobody would see does not offer the control
  assert.equal(maxScale(1024, 980), 1);
  // in projection a small file may already be above its size
  assert.equal(maxScale(512, 640), 1);
  assert.equal(maxScale(1000, 0), 1);
});

test("panning is held at the edges and centred on the side that fits", () => {
  const stage = { width: 1000, height: 600 };
  const frame = { width: 900, height: 600 };
  assert.deepEqual(clampView({ scale: 2, x: 900, y: -900 }, frame, stage, 3), { scale: 2, x: 400, y: -300 });
  assert.deepEqual(clampView({ scale: 9, x: 0, y: 0 }, frame, stage, 3).scale, 3);
  assert.deepEqual(clampView({ scale: 0.4, x: 50, y: 50 }, frame, stage, 3), FITTED);
  // a vertical photograph narrower than the stage does not drift sideways
  assert.equal(clampView({ scale: 1.5, x: 80, y: 0 }, { width: 400, height: 600 }, stage, 3).x, 0);
});

test("the detail under the pointer stays under it", () => {
  const point = { x: 120, y: -60 };
  const next = zoomAround(FITTED, 2.5, point);
  assert.equal((point.x - next.x) / next.scale, point.x);
  assert.equal((point.y - next.y) / next.scale, point.y);
});

test("only a clear sideways gesture changes photograph", () => {
  assert.equal(swipeDirection(-120, 10, 300), "next");
  assert.equal(swipeDirection(120, 10, 300), "previous");
  assert.equal(swipeDirection(-40, 5, 60), "next", "a quick flick is enough");
  assert.equal(swipeDirection(-40, 5, 400), null);
  assert.equal(swipeDirection(-120, 110, 300), null, "scrolling the page");
});

test("technical data only lists what the file holds", () => {
  assert.deepEqual(getTechnicalData({ exif: {} }), []);
  assert.deepEqual(getTechnicalData({ exif: { make: "Xiaomi", model: "Xiaomi 17T" } }), [{ key: "camera", value: "Xiaomi 17T" }]);
  assert.deepEqual(getTechnicalData({ exif: { make: "Sony", model: "A7", iso: 200 } }).map((entry) => entry.value), ["Sony A7", "200"]);
});
