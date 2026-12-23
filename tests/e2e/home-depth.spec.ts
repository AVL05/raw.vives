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
  // WebKit reports the GL errors that the tests inject as console errors.
  page.on("console", (message) => { if (message.type() === "error" && !message.text().startsWith("WebGL: INVALID_")) errors.push(message.text()); });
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

  // A new size needs new targets, and these come out incomplete. The new layout
  // also leaves the scene past its arrival, where nothing is drawn and nothing
  // can fail: whether a frame is drawn before ScrollTrigger notices is a race
  // (Edge draws it, WebKit often does not). So come back to the arrival.
  await page.evaluate(() => { (window as unknown as { ledger: Ledger }).ledger.breakTargets = true; });
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect(async () => {
    await arrive(page, "nocturne", 0.4);
    await expect(scene(page, "nocturne")).toHaveAttribute("data-depth", "off", { timeout: 400 });
  }).toPass({ timeout: 8000 });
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

type Fault = "attachment" | "program" | "exception" | "context";
type Faults = { fault: Fault | null; broken: number; exposed: number; lose?: WEBGL_lose_context };

/**
 * Breaks the frames of the nocturne on demand, without touching any size, and
 * counts the broken ones that were still on show when their task ended, which
 * is what the browser would have painted.
 */
const faults = (page: Page) => page.addInitScript(() => {
  const state: Faults = { fault: null, broken: 0, exposed: 0 };
  (window as unknown as { faults: Faults }).faults = state;
  const { bindFramebuffer, framebufferTexture2D, drawArrays, useProgram } = WebGL2RenderingContext.prototype;
  const active = (gl: WebGL2RenderingContext) => (gl.canvas as HTMLCanvasElement).closest?.('[data-composition="nocturne"]') ? state.fault : null;
  const witness = (canvas: HTMLCanvasElement) => {
    state.broken += 1;
    queueMicrotask(() => { if (canvas.isConnected && canvas.style.opacity !== "0") state.exposed += 1; });
  };
  WebGL2RenderingContext.prototype.bindFramebuffer = function (target, framebuffer) {
    bindFramebuffer.call(this, target, framebuffer);
    if (framebuffer && active(this) === "attachment") framebufferTexture2D.call(this, target, this.COLOR_ATTACHMENT0, this.TEXTURE_2D, null, 0);
  };
  WebGL2RenderingContext.prototype.drawArrays = function (...args) {
    const fault = active(this);
    if (fault) {
      witness(this.canvas as HTMLCanvasElement);
      if (fault === "exception") throw new Error("draw");
      if (fault === "context" && !this.isContextLost()) {
        state.lose = this.getExtension("WEBGL_lose_context")!;
        state.lose.loseContext();
      }
      if (fault === "program") {
        // The worst case: the last pass leaves the canvas black.
        if (this.getParameter(this.FRAMEBUFFER_BINDING) === null) this.clear(this.COLOR_BUFFER_BIT);
        useProgram.call(this, null);
      }
    }
    drawArrays.apply(this, args);
  };
});

const setFault = (page: Page, fault: Fault | null) => page.evaluate((next) => { (window as unknown as { faults: Faults }).faults.fault = next; }, fault);
const seen = (page: Page) => page.evaluate(() => {
  const { broken, exposed } = (window as unknown as { faults: Faults }).faults;
  return { broken, exposed };
});

/** The photograph alone at this position, as a reference. */
async function withoutLayer(page: Page) {
  const style = await page.addStyleTag({ content: ".rv-depth { visibility: hidden !important; }" });
  const picture = await photograph(page, "nocturne").screenshot();
  await style.evaluate((node) => (node as Element).remove());
  return picture;
}

for (const fault of ["attachment", "program", "exception"] as const) {
  test(`a valid layer that breaks at the same size never covers the photograph (${fault})`, async ({ page }) => {
    const errors = collectErrors(page);
    await allowSoftwareRendering(page);
    await account(page);
    await faults(page);
    await open(page, "nocturne");
    await ready(page, "nocturne");
    await arrive(page, "nocturne", 0.54);
    await expect.poll(() => opacity(page)).toBe(1);
    // Past the entrance of the caption and the settling of the camera.
    await page.waitForTimeout(1600);
    const reference = await withoutLayer(page);
    const size = await layer(page, "nocturne").evaluate((element) => [(element as HTMLCanvasElement).width, (element as HTMLCanvasElement).height]);
    await arrive(page, "nocturne", 0.4);
    await expect.poll(() => opacity(page)).toBe(1);
    expect(await layer(page, "nocturne").evaluate((element) => [(element as HTMLCanvasElement).width, (element as HTMLCanvasElement).height])).toEqual(size);
    const before = await ledger(page);

    await setFault(page, fault);
    await arrive(page, "nocturne", 0.54);
    await expect.poll(async () => (await seen(page)).broken).toBeGreaterThan(0);
    await page.waitForTimeout(1600);

    // What is seen is the photograph, and it was never anything else.
    const { step, share } = await difference(reference, await photograph(page, "nocturne").screenshot());
    test.info().annotations.push({ type: "fault", description: `${fault}: ${step} level, ${(share * 100).toFixed(3)} %` });
    expect(step).toBeLessThanOrEqual(noiseStep);
    // The page scrolls away and back between both captures, so more pixels may
    // round to the next level than in a still page (2.4 % in 3 of 90 runs).
    expect(share).toBeLessThanOrEqual(0.05);
    const { broken, exposed } = await seen(page);
    expect(exposed).toBe(0);
    await expect(scene(page, "nocturne")).toHaveAttribute("data-depth", "off");
    await expect(layer(page, "nocturne")).toHaveCount(0);

    // One failure is the last: no retries, and scrolling goes on.
    for (const progress of [1, 0.4, 0.7]) {
      await arrive(page, "nocturne", progress);
      await page.waitForTimeout(100);
    }
    expect((await seen(page)).broken).toBe(broken);
    const after = await ledger(page);
    expect(after.created).toEqual(before.created);

    // The other scene is not affected, and leaving releases everything.
    await scene(page, "monumental").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 1.2));
    await ready(page, "monumental");
    await arrive(page, "monumental", 0.6);
    await expect.poll(() => layer(page, "monumental").evaluate((element) => (element as HTMLElement).style.opacity)).toBe("1");
    await setFault(page, null);
    for (let visit = 0; visit < 3; visit += 1) {
      await page.getByRole("navigation").getByRole("link", { name: "Archivo" }).first().click();
      await expect(page).toHaveURL(/\/es\/archive/);
      await expect(canvas(page)).toHaveCount(0);
      expectReleased(await ledger(page));
      await page.goBack();
      await expect(page).toHaveURL(/\/es(#.*)?$/);
      await expect(page.locator("#main-content[data-cine]")).toHaveCount(1);
      // A new visit starts from scratch, and the layer works again.
      await scene(page, "nocturne").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
      await ready(page, "nocturne");
      await arrive(page, "nocturne", 0.4);
      await expect.poll(() => layer(page, "nocturne").evaluate((element) => (element as HTMLElement).style.opacity)).toBe("1");
    }
    expect(errors).toEqual([]);
  });
}

test("a context that dies in the middle of a frame is hidden at once and recovers", async ({ page }) => {
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await faults(page);
  await open(page, "nocturne");
  await ready(page, "nocturne");
  await arrive(page, "nocturne", 0.4);
  await expect.poll(() => opacity(page)).toBe(1);

  await setFault(page, "context");
  await arrive(page, "nocturne", 0.54);
  await expect.poll(async () => (await seen(page)).broken).toBeGreaterThan(0);
  await expect.poll(() => opacity(page)).toBe(0);
  await expect(scene(page, "nocturne")).not.toHaveAttribute("data-depth", /.+/);
  expect((await seen(page)).exposed).toBe(0);

  await setFault(page, null);
  await page.evaluate(() => (window as unknown as { faults: Faults }).faults.lose!.restoreContext());
  await ready(page, "nocturne");
  await scene(page, "nocturne").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
  await arrive(page, "nocturne", 0.4);
  await expect.poll(() => opacity(page)).toBe(1);
  expect(errors).toEqual([]);
});

/** After any resize, the arrival still draws a valid picture of the right size. */
async function expectValidArrival(page: Page) {
  await expect(async () => {
    // Just out of sight: from further away WebKit may not have fetched the lazy
    // photograph yet, and the layer waits for it.
    await scene(page, "nocturne").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 1.1));
    await ready(page, "nocturne");
    await arrive(page, "nocturne", 0.4);
    await expect.poll(() => opacity(page), { timeout: 1000 }).toBe(1);
    const { drawn, wanted } = await layer(page, "nocturne").evaluate((element) => {
      const { clientWidth: width, clientHeight: height } = element.closest(".rv-act-photo")!;
      const ratio = Math.min(3, Math.max(1.5, devicePixelRatio), Math.sqrt(2_400_000 / (width * height)));
      return { drawn: [(element as HTMLCanvasElement).width, (element as HTMLCanvasElement).height], wanted: [Math.round(width * ratio), Math.round(height * ratio)] };
    });
    expect(drawn).toEqual(wanted);
  }).toPass({ timeout: 15000 });
  // The veil of the night follows the scroll with a delay: it is not compared.
  const veil = await page.addStyleTag({ content: ".rv-shade { visibility: hidden !important; }" });
  // A new width can choose another file, and Chromium leaves the <img> blank
  // until it is decoded, with or without the layer: wait for the photograph.
  let alone = await sharp(await withoutLayer(page)).stats();
  await expect(async () => {
    alone = await sharp(await withoutLayer(page)).stats();
    expect(alone.channels[0]!.stdev).toBeGreaterThan(5);
  }).toPass({ timeout: 5000 });
  const shown = await sharp(await photograph(page, "nocturne").screenshot()).stats();
  await veil.evaluate((node) => (node as Element).remove());
  // The lens blurs; it does not change how light the picture is. Black would.
  for (const channel of [0, 1, 2]) expect(Math.abs(shown.channels[channel]!.mean - alone.channels[channel]!.mean)).toBeLessThan(3);
}

for (const [name, from, to] of [
  ["resizing the window", { width: 1440, height: 900 }, { width: 1200, height: 900 }],
  ["turning the phone", { width: 390, height: 844 }, { width: 844, height: 390 }],
] as const) {
  test(`${name} at any moment of the nocturne leaves a valid picture`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await allowSoftwareRendering(page);
    await page.setViewportSize(from);
    await open(page, "nocturne");
    let turned = false;
    const turn = () => {
      turned = !turned;
      return page.setViewportSize(turned ? to : from);
    };

    await test.step("while it is prepared", async () => { await turn(); await expectValidArrival(page); });
    await test.step("at the first frame", async () => {
      await scene(page, "nocturne").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 4));
      await expect(scene(page, "nocturne")).not.toHaveAttribute("data-depth", /.+/);
      await scene(page, "nocturne").evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 2));
      await ready(page, "nocturne");
      await Promise.all([arrive(page, "nocturne", 0.4), turn()]);
      await expectValidArrival(page);
    });
    await test.step("during the transition", async () => { await turn(); await expectValidArrival(page); });
    await test.step("while it is read", async () => { await read(page, "nocturne"); await turn(); await expectValidArrival(page); });
    await test.step("on the way out", async () => { await arrive(page, "nocturne", 2.5); await turn(); await expectValidArrival(page); });
    await test.step("with the context lost and restored", async () => {
      await layer(page, "nocturne").evaluate((element) => {
        const extension = (element as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
        (window as unknown as { restore: () => void }).restore = () => extension.restoreContext();
        extension.loseContext();
      });
      await expect.poll(() => opacity(page)).toBe(0);
      await turn();
      await page.evaluate(() => (window as unknown as { restore: () => void }).restore());
      await expectValidArrival(page);
    });
    expect(errors).toEqual([]);
  });
}

// What Chromium does when a turn of the phone changes the variant of an image
// that is being decoded.
for (const [name, rejections, state] of [["once", 1, "ready"], ["always", Infinity, "off"]] as const) {
  test(`a photograph whose decoding is rejected ${name} leaves the layer ${state}`, async ({ page }) => {
    const errors = collectErrors(page);
    await allowSoftwareRendering(page);
    await page.addInitScript((limit) => {
      const original = HTMLImageElement.prototype.decode;
      let rejected = 0;
      HTMLImageElement.prototype.decode = function decode() {
        if (!this.closest('[data-composition="nocturne"]') || rejected >= (limit ?? Infinity)) return original.call(this);
        rejected += 1;
        return Promise.reject(new DOMException("The source image cannot be decoded.", "EncodingError"));
      };
    }, Number.isFinite(rejections) ? rejections : null);
    await open(page, "nocturne");
    await expect(scene(page, "nocturne")).toHaveAttribute("data-depth", state);
    await arrive(page, "nocturne", 0.4);
    if (state === "ready") await expect.poll(() => opacity(page)).toBe(1);
    else await expect(layer(page, "nocturne")).toHaveCount(0);
    await expect(scene(page, "nocturne").locator("img")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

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
