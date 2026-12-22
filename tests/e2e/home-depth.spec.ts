import { expect, test, type Page } from "@playwright/test";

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
    await arrive(page, composition, 1);
    await expect.poll(() => opacity(page)).toBe(0);
    await page.waitForTimeout(1600);
    const box = scene(page, composition).locator(".rv-act-photo");
    const withLayer = await box.screenshot();
    await layer(page, composition).evaluate((element) => element.remove());
    expect(Buffer.compare(withLayer, await box.screenshot())).toBe(0);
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
    const original = WebGL2RenderingContext.prototype.getShaderParameter;
    WebGL2RenderingContext.prototype.getShaderParameter = function getShaderParameter(shader, name) {
      return name === this.COMPILE_STATUS ? false : original.call(this, shader, name);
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
