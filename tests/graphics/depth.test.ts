import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { arrivalRange, depthScenes, opticsAt, presenceAt, progressAt } from "../../lib/graphics/depth/optics";
import { createDepthRenderer, type SceneTextures } from "../../lib/graphics/depth/renderer";
import { homeActs } from "../../lib/home/acts";

const source = (path: string) => readFileSync(path, "utf8");

test("nothing is left of the lens where the photograph is read", () => {
  for (const spec of depthScenes) {
    const optics = opticsAt(spec, 1);
    assert.equal(optics.aperture, 0, `photo-${spec.photoId} aperture`);
    assert.equal(optics.dolly, 0, `photo-${spec.photoId} dolly`);
    assert.equal(presenceAt(optics), 0, `photo-${spec.photoId} presence`);
    // The layer is gone before the effect is: the handover shows no difference.
    assert.equal(presenceAt({ focus: 0, aperture: 0.01, dolly: 0 }), 0);
  }
});

test("focus travels once, from the near plane to the far one", () => {
  for (const spec of depthScenes) {
    let previous = opticsAt(spec, 0).focus;
    assert.equal(previous, spec.focus.near);
    for (let step = 1; step <= 100; step += 1) {
      const { focus, aperture } = opticsAt(spec, step / 100);
      assert.ok(focus <= previous + 1e-9, `photo-${spec.photoId} focus turns back at ${step}`);
      assert.ok(aperture >= 0 && aperture <= 1);
      previous = focus;
    }
    assert.ok(Math.abs(previous - spec.focus.far) < 1e-9, `photo-${spec.photoId} ends at ${previous}`);
  }
});

test("depth is drawn inside the frame of a journey photograph, subtly", () => {
  const journey = new Map<number, string>(homeActs.journey.map((step) => [step.photoId, step.composition]));
  for (const spec of depthScenes) {
    assert.ok(["monumental", "nocturne"].includes(journey.get(spec.photoId) ?? ""), `photo-${spec.photoId}`);
    for (const region of spec.regions) {
      assert.ok(region.points.length >= 3);
      for (const [x, y] of region.points) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
      for (const [, disparity] of region.stops) assert.ok(disparity >= 0 && disparity <= 1);
    }
    const [x0, y0, x1, y1] = spec.signature;
    assert.ok(x0 < x1 && y0 < y1 && x1 <= 1 && y1 <= 1);
    // Larger blurs or withdrawals read as a filter instead of a lens.
    assert.ok(spec.blur <= 0.01 && spec.dolly <= 0.06);
  }
});

test("every arrival ends on the reading position", () => {
  const geometry = { sceneTop: 4000, sceneHeight: 1530, boxTop: 4000, boxHeight: 900, viewport: 900 };
  for (const narrow of [false, true]) {
    for (const composition of ["monumental", "nocturne"] as const) {
      const range = arrivalRange(composition, narrow, { ...geometry, boxHeight: narrow ? 480 : 700 });
      assert.ok(range[1] > range[0], `${composition} narrow=${narrow}`);
      assert.equal(progressAt(range[0] - 1, range), 0);
      assert.equal(progressAt(range[1], range), 1);
      assert.equal(progressAt(range[1] + 500, range), 1);
    }
  }
});

test("the graphics layer adds no engine, loop or colour treatment", () => {
  const controller = source("lib/graphics/depth/controller.ts");
  const renderer = source("lib/graphics/depth/renderer.ts");
  const component = source("components/home/home-depth.tsx");
  for (const code of [controller, renderer, component]) {
    assert.doesNotMatch(code, /from "three|requestAnimationFrame|useState/);
  }
  assert.doesNotMatch(renderer, /toneMapping|pow\(/);
  assert.match(renderer, /failIfMajorPerformanceCaveat: true/);
  // The controller and its shaders arrive only when The Journey is near.
  assert.match(component, /import\("@\/lib\/graphics\/depth\/controller"\)/);
  assert.match(source("app/[locale]/page.tsx"), /<HomeDepth \/>/);
});

/** A context that accepts everything, records the calls and can be told to fail. */
function fakeContext() {
  const calls: string[] = [];
  const state = { error: 0, lost: false };
  const answers: Record<string, () => unknown> = {
    getExtension: () => null,
    getProgramParameter: () => true,
    checkFramebufferStatus: () => "FRAMEBUFFER_COMPLETE",
    getError: () => (state.error ? "INVALID_OPERATION" : "NO_ERROR"),
    isContextLost: () => state.lost,
  };
  const canvas = { width: 300, height: 150, getContext: () => gl };
  const gl: unknown = new Proxy({}, {
    get: (_, name: string) => {
      if (name === "drawingBufferWidth") return canvas.width;
      if (name === "drawingBufferHeight") return canvas.height;
      if (/^[A-Z0-9_]+$/.test(name)) return name;
      return () => {
        calls.push(name);
        return answers[name] ? answers[name]() : {};
      };
    },
  });
  return { calls, state, canvas: canvas as unknown as HTMLCanvasElement };
}

test("every frame is checked once, with nothing slower than getError", async () => {
  const { calls, state, canvas } = fakeContext();
  const renderer = (await createDepthRenderer(canvas))!;
  const textures = { image: {}, depth: {} } as SceneTextures;
  const parameters = { coverScale: [1, 1], coverOffset: [0, 0], centre: [0.5, 0.5], signature: [0, 0, 1, 1], focus: 0, aperture: 1, dolly: 0, radius: 8 } as const;
  assert.equal(renderer.resize(800, 450), true);

  for (let frame = 0; frame < 3; frame += 1) {
    calls.length = 0;
    assert.equal(renderer.resize(800, 450), true);
    assert.equal(renderer.draw(textures, parameters), true);
    assert.equal(calls.filter((name) => name === "getError").length, 1);
    // Neither readbacks and waits, nor anything allocated by an equal frame.
    assert.deepEqual(calls.filter((name) => /^(readPixels|finish|flush|fenceSync|clientWaitSync|checkFramebufferStatus|create|tex)/.test(name)), []);
  }

  // The size has not changed since the last valid frame.
  state.error = 1;
  assert.equal(renderer.draw(textures, parameters), false);
  // A dead context reports its error once and then answers NO_ERROR.
  state.error = 0;
  state.lost = true;
  assert.equal(renderer.draw(textures, parameters), false);
});
