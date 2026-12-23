import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.locator('.rv-room[data-ready="true"]')).toBeVisible();
};
const room = (page: Page) => page.locator(".rv-room");
const stage = (page: Page) => page.locator(".rv-room__stage");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const scale = (page: Page) => page.locator(".rv-room__frame").evaluate((frame: HTMLElement) =>
  Number(/scale\(([\d.]+)\)/.exec(frame.style.transform)?.[1] ?? 1));
const offset = (page: Page) => page.locator(".rv-room__frame").evaluate((frame: HTMLElement) =>
  // WebKit drops a zero in the second place
  (/translate\(([-\d.]+)px(?:, ([-\d.]+)px)?\)/.exec(frame.style.transform) ?? [0, 0, 0]).slice(1).map((value) => Number(value ?? 0)));

// horizontal, vertical, panoramic, square and the smallest file
for (const { width, height } of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 320, height: 640 }]) {
  test(`photographs are whole, undistorted and never enlarged at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const id of [66, 67, 3, 11, 35]) {
      await open(page, `/es/photo/${id}`);
      const facts = await page.evaluate(() => {
        const frame = document.querySelector<HTMLElement>(".rv-room__frame")!;
        const box = frame.getBoundingClientRect();
        const area = document.querySelector(".rv-room__stage")!.getBoundingClientRect();
        const [w, h] = frame.style.aspectRatio.split("/").map(Number);
        const keys = [...document.querySelectorAll(".rv-room__key")].map((key) => key.getBoundingClientRect());
        return {
          distortion: Math.abs(box.width / box.height - w / h),
          enlarged: box.width > w + 1,
          whole: box.left >= area.left - 1 && box.right <= area.right + 1 && box.top >= area.top - 1 && box.bottom <= area.bottom + 1,
          keys: keys.every((key) => key.width >= 43.5 && key.height >= 43.5 && key.right <= innerWidth + 1 && key.bottom <= innerHeight + 1),
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(facts.distortion, `photo ${id}`).toBeLessThan(0.03);
      expect(facts, `photo ${id}`).toMatchObject({ enlarged: false, whole: true, keys: true, overflow: false });
    }
  });
}

test("zoom: keys, double click, dragging with limits and reset", async ({ page }) => {
  await open(page, "/es/photo/66");
  await stage(page).focus();
  await page.keyboard.press("+");
  await expect.poll(() => scale(page)).toBeCloseTo(1.6, 1);
  await page.keyboard.press("0");
  await expect.poll(() => scale(page)).toBe(1);

  await stage(page).dblclick();
  await expect.poll(() => scale(page)).toBeCloseTo(2.5, 1);
  const box = (await stage(page).boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + 3000, middle.y + 3000, { steps: 4 });
  await page.mouse.up();
  const edges = await page.evaluate(() => {
    const frame = document.querySelector(".rv-room__frame")!.getBoundingClientRect();
    const area = document.querySelector(".rv-room__stage")!.getBoundingClientRect();
    return [frame.left - area.left, frame.top - area.top];
  });
  expect(Math.max(...edges)).toBeLessThanOrEqual(1);

  // arrows move across the enlarged photograph instead of changing it
  const [before] = await offset(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await offset(page))[0]).toBeLessThan(before!);
  await expect(page).toHaveURL(/\/photo\/66$/);

  await button(page, /^Ajustar a la pantalla/).click();
  await expect.poll(() => scale(page)).toBe(1);
  for (let i = 0; i < 8 && await button(page, "Ampliar").getAttribute("aria-disabled") !== "true"; i += 1) await button(page, "Ampliar").click();
  await expect(button(page, "Ampliar")).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, /\(100 %\)/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => scale(page)).toBe(1);
});

test("looking closer brings the full file only when the variant falls short", async ({ page }) => {
  await open(page, "/es/photo/67");
  await expect(page.locator(".rv-room__detail")).toHaveCount(0);
  await button(page, "Ampliar").click();
  await expect(page.locator(".rv-room__detail")).toHaveAttribute("src", /original\/67\.webp$/);
  // nothing left to enlarge: there is no control either
  await page.setViewportSize({ width: 1440, height: 1200 });
  await open(page, "/es/photo/35");
  await expect(button(page, "Ampliar")).toHaveCount(0);
});

test("moving on keeps the series, the way back and a working history", async ({ page }) => {
  await page.goto("/es/series/porto-river-night");
  await page.locator("[data-series-photo-link], .rv-frame a").first().click();
  await expect(page).toHaveURL(/series=porto-river-night/);
  await expect(room(page)).toHaveAttribute("data-ready", "true");
  const first = page.url();
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(first);
  await expect(page).toHaveURL(/series=porto-river-night/);
  const second = page.url();
  await page.getByRole("link", { name: /^Siguiente/ }).first().click();
  await expect(page).not.toHaveURL(second);
  await page.goBack();
  await expect(page).toHaveURL(second);
  await page.getByRole("link", { name: /Volver/ }).first().click();
  await expect(page).toHaveURL(/\/series\/porto-river-night/);
});

test("projection covers the window, survives a change of photograph and gives the focus back", async ({ page }) => {
  await open(page, "/es/photo/21");
  await button(page, "Pantalla completa").click();
  await expect(room(page)).toHaveAttribute("data-mode", "projection");
  const leave = button(page, "Salir de pantalla completa");
  await expect(leave).toBeFocused();
  expect(await page.evaluate(() => Boolean(document.querySelector("footer")?.closest("[inert]") && document.querySelector("header")?.closest("[inert]")))).toBe(true);

  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(/photo\/21$/);
  await expect(room(page)).toHaveAttribute("data-mode", "projection");

  // the controls withdraw and any key brings them back
  await page.mouse.move(10, 10);
  await expect(room(page)).toHaveAttribute("data-controls", "hidden", { timeout: 6000 });
  await page.keyboard.press("Shift");
  await expect(room(page)).toHaveAttribute("data-controls", "shown");
  await page.keyboard.press("Escape");
  await expect(room(page)).toHaveAttribute("data-mode", "gallery");
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  await expect(page.locator("[inert]")).toHaveCount(0);
});

test("without the full screen API the projection still fills the window", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["requestFullscreen", "webkitRequestFullscreen"]) {
      Object.defineProperty(Element.prototype, name, { configurable: true, value: undefined });
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value: undefined });
    }
  });
  await open(page, "/es/photo/67");
  const enter = button(page, "Pantalla completa");
  await enter.click();
  await expect(room(page)).toHaveAttribute("data-mode", "projection");
  const box = await room(page).boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 1280, height: 720 });
  await page.keyboard.press("Escape");
  await expect(room(page)).toHaveAttribute("data-mode", "gallery");
  await expect(enter).toBeFocused();
});

test("behind the frame opens beside the photograph and only states known facts", async ({ page }) => {
  await open(page, "/es/photo/52");
  const info = button(page, "Tras el encuadre");
  const panel = page.locator("#behind-the-frame");
  await expect(panel).toBeHidden();
  await info.click();
  await expect(info).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("heading")).toBeFocused();
  await expect(panel.locator("dl")).toContainText("Xiaomi 17T");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(info).toBeFocused();

  await open(page, "/es/photo/67");
  await info.click();
  await expect(panel.locator("dt")).toHaveText(["Categoría", "Año", "Archivo publicado"]);
  expect(await panel.locator("dd").evaluateAll((all) => all.every((dd) => dd.textContent?.trim()))).toBe(true);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  // Real pointer events: a finger, or two of them, over the stage.
  const gesture = (page: Page, frames: Array<Array<[number, number]>>) => stage(page).evaluate(async (element, steps) => {
    const box = element.getBoundingClientRect();
    element.setPointerCapture = () => undefined;
    const send = (type: string, id: number, [x, y]: [number, number]) => element.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", isPrimary: id === 1, clientX: box.x + box.width / 2 + x, clientY: box.y + box.height / 2 + y,
    }));
    steps[0]!.forEach((at, i) => send("pointerdown", i + 1, at));
    for (const step of steps.slice(1)) {
      await new Promise(requestAnimationFrame);
      step.forEach((at, i) => send("pointermove", i + 1, at));
    }
    steps.at(-1)!.forEach((at, i) => send("pointerup", i + 1, at));
  }, frames);

  test("pinch enlarges, a drag then pans, and double tap fits again", async ({ page }) => {
    await open(page, "/es/photo/66");
    await gesture(page, [[[-30, 0], [30, 0]], [[-60, 0], [60, 0]], [[-90, 0], [90, 0]]]);
    await expect.poll(() => scale(page)).toBeCloseTo(3, 1);
    const [before] = await offset(page);
    await gesture(page, [[[0, 0]], [[-40, 0]], [[-120, 0]]]);
    expect((await offset(page))[0]).toBeLessThan(before!);
    await expect(page).toHaveURL(/photo\/66$/);
    await page.waitForTimeout(350);
    await gesture(page, [[[0, 0]]]);
    await gesture(page, [[[0, 0]]]);
    await expect.poll(() => scale(page)).toBe(1);
  });

  test("a sideways swipe changes photograph; a vertical one does not", async ({ page }) => {
    await open(page, "/es/photo/21");
    await gesture(page, [[[0, 0]], [[5, -60]], [[8, -140]]]);
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/photo\/21$/);
    await gesture(page, [[[60, 0]], [[0, 2]], [[-90, 4]]]);
    await expect(page).not.toHaveURL(/photo\/21$/);
  });

  test("one tap shows and hides the controls of the projection", async ({ page }) => {
    await open(page, "/es/photo/21");
    await button(page, "Pantalla completa").tap();
    await expect(room(page)).toHaveAttribute("data-mode", "projection");
    const shown = await room(page).getAttribute("data-controls");
    await stage(page).tap({ position: { x: 195, y: 300 } });
    await expect(room(page)).toHaveAttribute("data-controls", shown === "shown" ? "hidden" : "shown");
  });

  test("every control stays in reach with the photograph enlarged", async ({ page }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 700 });
      await open(page, "/es/photo/66");
      await button(page, "Ampliar").tap();
      const outside = await page.locator(".rv-room__key:visible").evaluateAll((keys) => keys.filter((key) => key.getBoundingClientRect().right > innerWidth).length);
      expect(outside).toBe(0);
    }
  });
});

test("reduced motion changes photograph and mode without a transition", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const native = document.startViewTransition?.bind(document);
    if (native) document.startViewTransition = (...args) => { document.documentElement.dataset.used = "true"; return native(...args); };
  });
  await open(page, "/es/photo/21");
  await button(page, "Tras el encuadre").click();
  await expect(page.locator("#behind-the-frame")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(/photo\/21$/);
  await expect(page.locator("#behind-the-frame")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-used", "true");
});

// The page scrolls smoothly from a script, which must leave the wheel alone over
// a pane with more to show, and take it back when the pane fits.
for (const { height, scrolls } of [{ height: 600, scrolls: "pane" }, { height: 700, scrolls: "pane" }, { height: 900, scrolls: "page" }]) {
  test(`the wheel over behind the frame moves the ${scrolls} in a window ${height} high`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height });
    await open(page, "/es/photo/53");
    await button(page, "Tras el encuadre").click();
    const panel = page.locator("#behind-the-frame");
    await expect(panel.getByRole("heading")).toBeFocused();
    await expect(page.locator("html")).toHaveClass(/lenis/);
    // While the pane opens, the transition lies over the page and takes the pointer.
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
    const moved = () => panel.evaluate((pane) => ({ pane: pane.scrollTop > 0, page: window.scrollY > 0 }));
    const box = (await panel.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 200);
    await expect.poll(moved).toEqual({ pane: scrolls === "pane", page: scrolls === "page" });
    if (scrolls === "page") return;

    const hidden = () => panel.evaluate((pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop);
    await page.mouse.wheel(0, 600);
    await expect.poll(hidden).toBeLessThanOrEqual(1);
    await page.mouse.move(200, 300);
    await page.mouse.wheel(0, 200);
    await expect.poll(moved).toEqual({ pane: true, page: true });
  });
}

test("without JavaScript the photograph, its facts and its neighbours are on the page", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/es/photo/21");
  await expect(page.locator(".rv-room__frame img").first()).toBeVisible();
  await expect(page.locator("#behind-the-frame dl")).toBeVisible();
  await page.getByRole("link", { name: /^Siguiente/ }).first().click();
  await expect(page).not.toHaveURL(/photo\/21$/);
  await context.close();
});
