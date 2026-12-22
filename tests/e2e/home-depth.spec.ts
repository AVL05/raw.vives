import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

// The graphics layer of The Journey: it may only ever add to the photograph
// that is already on the page, and must leave it untouched where it is read.

test.use({ viewport: { width: 1440, height: 900 } });

/** CI renders WebGL in software, which production deliberately refuses. */
const allowSoftwareRendering = (page: Page) => page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, type: string, options?: object) {
    return original.call(this, type, options ? { ...options, failIfMajorPerformanceCaveat: false } : options);
  } as typeof original;
});

const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

const scene = (page: Page, composition: "monumental" | "nocturne") => page.locator(`.rv-scene[data-composition="${composition}"]`);
const canvas = (page: Page) => page.locator("canvas.rv-depth");
const layer = (page: Page, composition: "monumental" | "nocturne") => scene(page, composition).locator("canvas.rv-depth");

/** Scrolls so a scene is `progress` of the way from arriving to being read. */
async function arrive(page: Page, composition: "monumental" | "nocturne", progress: number) {
  // The layer only takes over a photograph it has first seen off screen, so the
  // previous position needs a couple of frames before moving on.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await scene(page, composition).evaluate((element, [kind, amount]) => {
    const box = element.querySelector(".rv-act-photo")!.getBoundingClientRect();
    const whole = element.getBoundingClientRect();
    const boxTop = box.top + scrollY;
    const sceneTop = whole.top + scrollY;
    const range = kind === "monumental"
      ? innerWidth < 900
        ? [boxTop - innerHeight * 0.92, boxTop + box.height / 2 - innerHeight * 0.46]
        : [sceneTop - innerHeight * 0.75, sceneTop + whole.height - innerHeight]
      : [boxTop + box.height * 0.75 - innerHeight, boxTop + box.height / 2 - innerHeight / 2];
    scrollTo(0, range[0] + (range[1] - range[0]) * (amount as number));
  }, [composition, progress] as const);
}

/** Approach from further up, so the scene is prepared before it is seen. */
async function open(page: Page, composition: "monumental" | "nocturne", url = "/es") {
  await page.goto(url);
  await expect(page.locator("#main-content[data-cine]")).toHaveCount(1);
  await page.locator("#journey-title").evaluate((element) => element.scrollIntoView());
  await scene(page, composition).evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
}

async function ready(page: Page, composition: "monumental" | "nocturne") {
  await expect(scene(page, composition)).toHaveAttribute("data-depth", "ready");
}

/** The most opaque layer on the page: at most one scene is ever arriving. */
const opacity = (page: Page) => canvas(page).evaluateAll((elements) => Math.max(0, ...elements.map((element) => Number((element as HTMLElement).style.opacity))));

test("each scene keeps its own canvas in place as the journey goes by", async ({ page }) => {
  await allowSoftwareRendering(page);
  await open(page, "monumental");
  for (const composition of ["monumental", "nocturne", "monumental"] as const) {
    await scene(page, composition).evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 1.2));
    await ready(page, composition);
    await arrive(page, composition, 0.6);
    await expect.poll(() => layer(page, composition).evaluate((element) => (element as HTMLElement).style.opacity)).toBe("1");
    await expect(layer(page, composition)).toHaveCount(1);
  }
  expect(await canvas(page).count()).toBeLessThanOrEqual(2);
});

// Two captures of an unchanged page are not byte-identical where the GPU
// rasterises it: with or without this layer (WebGL off included), single levels
// move on under 1 % of the pixels. These bounds hold that noise and nothing
// that can be seen: a change of two levels anywhere, or of one level over a
// wide area, fails. The last test of this file proves it. Both captures must
// come from the same page load: separate loads can settle on rasters two levels
// apart, again with or without the layer.
const noiseStep = 1;
const noiseShare = 0.02;

/** Largest change of any channel and share of the pixels that changed. */
async function difference(first: Buffer, second: Buffer) {
  const [a, b] = await Promise.all([first, second].map((png) => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (a!.info.width !== b!.info.width || a!.info.height !== b!.info.height) return { step: 255, share: 1 };
  let step = 0;
  let changed = 0;
  for (let index = 0; index < a!.data.length; index += 3) {
    const pixel = Math.max(
      Math.abs(a!.data[index]! - b!.data[index]!),
      Math.abs(a!.data[index + 1]! - b!.data[index + 1]!),
      Math.abs(a!.data[index + 2]! - b!.data[index + 2]!),
    );
    if (pixel > 0) changed += 1;
    if (pixel > step) step = pixel;
  }
  return { step, share: changed / (a!.info.width * a!.info.height) };
}

const photograph = (page: Page, composition: "monumental" | "nocturne") => scene(page, composition).locator(".rv-act-photo");

/** Comes through the arrival and stops where the photograph is read. */
async function read(page: Page, composition: "monumental" | "nocturne") {
  await arrive(page, composition, 1);
  await expect.poll(() => opacity(page)).toBe(0);
  await page.waitForTimeout(1600);
}

for (const composition of ["monumental", "nocturne"] as const) {
  test(`the lens works while ${composition} arrives, retraces on the way back and leaves no trace`, async ({ page }) => {
    const errors = collectErrors(page);
    await allowSoftwareRendering(page);
    await open(page, composition);
    await ready(page, composition);

    await arrive(page, composition, 0.6);
    await expect.poll(() => opacity(page)).toBe(1);
    await expect(layer(page, composition)).toHaveCount(1);
    await expect.poll(() => layer(page, composition).evaluate((element) => (element as HTMLElement).style.opacity)).toBe("1");

    await arrive(page, composition, 1);
    await expect.poll(() => opacity(page)).toBe(0);
    await arrive(page, composition, 0.6);
    await expect.poll(() => opacity(page)).toBe(1);

    // Read position: the pixels are those of the photograph alone.
    await read(page, composition);
    const box = photograph(page, composition);
    const withLayer = await box.screenshot();
    await layer(page, composition).evaluate((element) => element.remove());
    const { step, share } = await difference(withLayer, await box.screenshot());
    test.info().annotations.push({ type: "noise", description: `canvas removed: ${step} level, ${(share * 100).toFixed(3)} %` });
    expect(step).toBeLessThanOrEqual(noiseStep);
    expect(share).toBeLessThanOrEqual(noiseShare);
    expect(errors).toEqual([]);
  });
}

test("narrow screens keep the rack focus and drop the lake effect", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await allowSoftwareRendering(page);
  await open(page, "nocturne");
  await ready(page, "nocturne");
  await arrive(page, "nocturne", 0.4);
  await expect.poll(() => opacity(page)).toBe(1);
  await expect(scene(page, "monumental")).not.toHaveAttribute("data-depth", /.+/);
});

const failures: Array<[string, () => void]> = [
  ["WebGL 2 is unavailable", () => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, type: string, options?: object) {
      return type === "webgl2" ? null : original.call(this, type, options);
    } as typeof original;
  }],
  ["a shader does not compile", () => {
    const original = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function shaderSource(shader, source) {
      original.call(this, shader, `${source}\n#error broken on purpose`);
    };
  }],
  ["a texture cannot be prepared", () => {
    window.createImageBitmap = () => Promise.reject(new Error("decode"));
  }],
];

for (const [name, sabotage] of failures) {
  test(`the photograph stays when ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await allowSoftwareRendering(page);
    await page.addInitScript(sabotage);
    await open(page, "monumental");
    await expect(scene(page, "monumental")).toHaveAttribute("data-depth", "off");
    await arrive(page, "monumental", 0.6);
    await expect(canvas(page)).toHaveCount(0);
    await expect(scene(page, "monumental").locator("img")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

type Ledger = { created: Record<string, number>; deleted: Record<string, number>; bitmaps: number; closed: number; shown: number; contexts: WebGL2RenderingContext[]; breakTargets?: boolean };

/**
 * Counts what the layer allocates and frees, and records the highest opacity any
 * of its canvases ever had: a canvas that was shown for one frame still counts.
 */
const account = (page: Page) => page.addInitScript(() => {
  const ledger: Ledger = { created: {}, deleted: {}, bitmaps: 0, closed: 0, shown: 0, contexts: [] };
  (window as unknown as { ledger: Ledger }).ledger = ledger;
  const prototype = WebGL2RenderingContext.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const kind of ["Program", "Shader", "Texture", "Framebuffer", "VertexArray"]) {
    for (const [verb, book] of [["create", ledger.created], ["delete", ledger.deleted]] as const) {
      const original = prototype[`${verb}${kind}`]!;
      prototype[`${verb}${kind}`] = function (this: WebGL2RenderingContext, ...args: unknown[]) {
        book[kind] = (book[kind] ?? 0) + 1;
        if (!ledger.contexts.includes(this)) ledger.contexts.push(this);
        return original.apply(this, args);
      };
    }
  }
  const decode = window.createImageBitmap.bind(window);
  window.createImageBitmap = (async (...args: Parameters<typeof decode>) => {
    const bitmap = await decode(...args);
    ledger.bitmaps += 1;
    const close = bitmap.close.bind(bitmap);
    bitmap.close = () => { ledger.closed += 1; close(); };
    return bitmap;
  }) as typeof window.createImageBitmap;
  new MutationObserver((records) => {
    for (const { target } of records) {
      if (target instanceof HTMLCanvasElement && target.classList.contains("rv-depth")) ledger.shown = Math.max(ledger.shown, Number(target.style.opacity));
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] });
});

/** The render targets get no colour attachment: the framebuffers stay incomplete. */
const incompleteTargets = (page: Page, when: "always" | "on demand") => page.addInitScript((mode) => {
  const original = WebGL2RenderingContext.prototype.framebufferTexture2D;
  WebGL2RenderingContext.prototype.framebufferTexture2D = function framebufferTexture2D(target, attachment, kind, texture, level) {
    const broken = mode === "always" || (window as unknown as { ledger: Ledger }).ledger.breakTargets;
    original.call(this, target, attachment, kind, broken ? null : texture, level);
  };
}, when);

const ledger = (page: Page) => page.evaluate(() => {
  const { created, deleted, bitmaps, closed, shown, contexts } = (window as unknown as { ledger: Ledger }).ledger;
  return { created, deleted, bitmaps, closed, shown, contexts: contexts.length, lost: contexts.filter((context) => context.isContextLost()).length };
});

/** Everything the failed preparation created has been handed back. */
function expectReleased(books: Awaited<ReturnType<typeof ledger>>) {
  for (const kind of ["Program", "Texture", "Framebuffer"]) expect(books.deleted[kind] ?? 0, kind).toBeGreaterThanOrEqual(books.created[kind] ?? 0);
  expect(books.closed).toBe(books.bitmaps);
  expect(books.lost).toBe(books.contexts);
}

test("incomplete framebuffers never put a canvas over the photograph", async ({ page }) => {
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await account(page);
  await incompleteTargets(page, "always");
  await open(page, "nocturne");
  await expect(scene(page, "nocturne")).toHaveAttribute("data-depth", "off");
  await arrive(page, "nocturne", 0.4);
  await page.waitForTimeout(400);
  await expect(layer(page, "nocturne")).toHaveCount(0);
  await expect(scene(page, "nocturne").locator("img")).toBeVisible();
  const books = await ledger(page);
  expect(books.shown).toBe(0);
  expectReleased(books);
  expect(errors).toEqual([]);
});

test("a failure while drawing hands the scene back to the photograph, for good", async ({ page }) => {
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await account(page);
  await incompleteTargets(page, "on demand");
  await open(page, "nocturne");
  await ready(page, "nocturne");
  await arrive(page, "nocturne", 0.4);
  await expect.poll(() => opacity(page)).toBe(1);

  // A new size needs new targets, and these come out incomplete.
  await page.evaluate(() => { (window as unknown as { ledger: Ledger }).ledger.breakTargets = true; });
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(scene(page, "nocturne")).toHaveAttribute("data-depth", "off");
  await expect(layer(page, "nocturne")).toHaveCount(0);

  const before = await ledger(page);
  for (const progress of [1, 0.4, 0.7]) await arrive(page, "nocturne", progress);
  await page.waitForTimeout(400);
  const after = await ledger(page);
  // No second attempt: nothing new is allocated.
  expect(after.created.Program).toBe(before.created.Program);
  expect(after.created.Framebuffer).toBe(before.created.Framebuffer);
  await expect(layer(page, "nocturne")).toHaveCount(0);
  await expect(scene(page, "nocturne").locator("img")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a shader that fails releases the programs and the context", async ({ page }) => {
  await allowSoftwareRendering(page);
  await account(page);
  await page.addInitScript(failures[1]![1]);
  await open(page, "monumental");
  await expect(scene(page, "monumental")).toHaveAttribute("data-depth", "off");
  expectReleased(await ledger(page));
});

test("a lost context shows the photograph and recovers", async ({ page }) => {
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await open(page, "monumental");
  await ready(page, "monumental");
  await arrive(page, "monumental", 0.6);
  await expect.poll(() => opacity(page)).toBe(1);

  await layer(page, "monumental").evaluate((element) => {
    const extension = (element as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    (window as unknown as { restore: () => void }).restore = () => extension.restoreContext();
    extension.loseContext();
  });
  await expect.poll(() => opacity(page)).toBe(0);

  await page.evaluate(() => (window as unknown as { restore: () => void }).restore());
  await ready(page, "monumental");
  // It does not take over a photograph already on screen: leave and come back.
  await scene(page, "monumental").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
  await arrive(page, "monumental", 0.6);
  await expect.poll(() => opacity(page)).toBe(1);
  expect(errors).toEqual([]);
});

test("leaving the home releases the context and coming back starts again", async ({ page }) => {
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await open(page, "monumental");
  await ready(page, "monumental");
  await arrive(page, "monumental", 0.6);
  await expect.poll(() => opacity(page)).toBe(1);
  await layer(page, "monumental").evaluate((element) => { (window as unknown as { left: HTMLCanvasElement }).left = element as HTMLCanvasElement; });

  await page.getByRole("navigation").getByRole("link", { name: "Archivo" }).first().click();
  await expect(page).toHaveURL(/\/es\/archive/);
  await expect(canvas(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { left: HTMLCanvasElement }).left.getContext("webgl2")!.isContextLost())).toBe(true);

  await page.goBack();
  await expect(page).toHaveURL(/\/es(#.*)?$/);
  await expect(page.locator("#main-content[data-cine]")).toHaveCount(1);
  await scene(page, "monumental").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
  await ready(page, "monumental");
  await arrive(page, "monumental", 0.6);
  await expect.poll(() => opacity(page)).toBe(1);
  expect(errors).toEqual([]);
});

for (const [name, media] of [["reduced motion", { reducedMotion: "reduce" }], ["forced colours", { forcedColors: "active" }]] as const) {
  test(`no graphics layer with ${name}, also when switched on mid-visit`, async ({ page }) => {
    await allowSoftwareRendering(page);
    await open(page, "monumental");
    await ready(page, "monumental");
    await arrive(page, "monumental", 0.6);
    await expect.poll(() => opacity(page)).toBe(1);

    await page.emulateMedia(media);
    await expect(canvas(page)).toHaveCount(0);
    await page.reload();
    await scene(page, "monumental").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(canvas(page)).toHaveCount(0);
    await expect(scene(page, "monumental")).not.toHaveAttribute("data-depth", /.+/);
  });
}

// Negative control: the bounds of the comparison must not hide a real defect.
const image = '.rv-scene[data-composition="nocturne"] .rv-act-photo img';
const defects: Array<[string, string]> = [
  ["a canvas that is never switched off", ".rv-depth { opacity: 1 !important; }"],
  ["a missing photograph", `${image} { visibility: hidden !important; }`],
  ["a 3 % darkening", `${image} { filter: brightness(0.97) !important; }`],
  ["a shift of colour", `${image} { filter: saturate(0.9) !important; }`],
  ["lost detail", `${image} { filter: blur(0.5px) !important; }`],
  ["a tighter crop", `${image} { transform: scale(1.005) !important; }`],
  ["a moved composition", `${image} { transform: translate(1px, 0) !important; }`],
];

test("the comparison at the read position sees a real defect", async ({ page }) => {
  await allowSoftwareRendering(page);
  await open(page, "nocturne");
  await ready(page, "nocturne");
  await arrive(page, "nocturne", 0.6);
  await expect.poll(() => opacity(page)).toBe(1);
  await read(page, "nocturne");
  const box = photograph(page, "nocturne");
  const clean = await box.screenshot();

  for (const [name, css] of defects) {
    const style = await page.addStyleTag({ content: css });
    const { step, share } = await difference(clean, await box.screenshot());
    await style.evaluate((node) => (node as Element).remove());
    test.info().annotations.push({ type: "defect", description: `${name}: ${step} levels, ${(share * 100).toFixed(3)} %` });
    expect(step > noiseStep || share > noiseShare, name).toBe(true);
  }
  // And undone, the picture is within the noise again.
  const { step, share } = await difference(clean, await box.screenshot());
  expect(step).toBeLessThanOrEqual(noiseStep);
  expect(share).toBeLessThanOrEqual(noiseShare);
});
