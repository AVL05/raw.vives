import { expect, test, type Page } from "@playwright/test";

const lit = (page: Page) => page.locator('[data-lit="true"] a');
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("the light table shows the whole collection and switches off what a filter leaves out", async ({ page }) => {
  await page.goto("/es/archive");
  await expect(lit(page)).toHaveCount(46);
  await page.evaluate(() => scrollTo({ top: 2600, behavior: "instant" }));

  await page.getByRole("button", { name: /^Fauna/ }).click();
  await expect(page).toHaveURL(/category=fauna/);
  await expect(lit(page)).toHaveCount(9);
  await expect(page.locator("[data-sheet-photo]")).toHaveCount(46);
  await expect(page.locator("[data-archive-item]")).toHaveCount(9);
  // The new selection is read from its start, not from the middle.
  await expect(page.locator("[data-archive-item]").first()).toBeInViewport();

  await page.getByLabel("Año", { exact: true }).selectOption("2025");
  await expect(lit(page)).toHaveCount(5);
  await page.goBack();
  await expect(lit(page)).toHaveCount(9);
  await page.getByRole("button", { name: "Restablecer archivo" }).click();
  await expect(lit(page)).toHaveCount(46);
  await expect(page).toHaveURL(/\/es\/archive#archive$/);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`the light table is one keyboard stop and gets the focus back (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/es/archive?category=paisaje");
    await expect(page.locator('[data-sheet-photo][tabindex="0"]')).toHaveCount(1);
    await page.locator('[data-sheet-photo][tabindex="0"]').focus();
    // The last landscape is not among the prints loaded: only the table has it.
    await page.keyboard.press("End");
    const last = lit(page).last();
    await expect(last).toBeFocused();
    await expect(page.locator(".rv-table__title")).toHaveText("Dientes de piedra");
    const id = await last.getAttribute("data-sheet-photo");
    await expect(page.locator(`#archive-photo-${id}`)).toHaveCount(0);
    const position = await page.evaluate(() => scrollY);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/es/photo/${id}\\?category=paisaje`));
    await page.locator('a[href$="category=paisaje#archive"]').first().click();
    await expect(page.locator(`[data-sheet-photo="${id}"]`)).toBeFocused();
    await expect.poll(() => page.evaluate((stored) => Math.abs(scrollY - stored), position)).toBeLessThanOrEqual(1);
  });
}

test("loading more keeps every print in its place and moves on to the first new one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/es/archive");
  const places = () => page.locator("[data-archive-item]").evaluateAll((items) => items.slice(0, 12).map((item) => {
    const { left, top, width, height } = item.getBoundingClientRect();
    return [left, top + scrollY, width, height].map(Math.round);
  }));
  const before = await places();
  await page.getByRole("button", { name: "Cargar más" }).click();
  await expect(page.locator("[data-archive-item]")).toHaveCount(20);
  await expect(page.locator("[data-archive-item]").nth(12).locator("a")).toBeFocused();
  expect(await places()).toEqual(before);
});

test("a jump down the page never lands on prints that stay hidden", async ({ page }) => {
  await page.goto("/es/archive?page=6");
  await expect(page.locator("[data-archive-item]")).toHaveCount(46);
  for (const place of [9, 22, 40]) {
    const print = page.locator("[data-archive-item]").nth(place);
    await print.evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }));
    await expect.poll(() => print.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
  }
});

for (const width of [320, 390, 768, 1024, 1440, 2560]) {
  test(`every print is whole and inside the page at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/en/archive?page=6");
    await expect(page.locator("[data-archive-item]")).toHaveCount(46);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const wrong = await page.locator("[data-archive-item]").evaluateAll((items) => items.flatMap((item) => {
      const media = item.querySelector(".rv-print__media")!.getBoundingClientRect();
      const caption = item.querySelector("figcaption")!.getBoundingClientRect();
      const style = getComputedStyle(item);
      const ratio = Number(style.getPropertyValue("--r"));
      const source = Number.parseFloat(style.getPropertyValue("--w"));
      const ok = Math.abs(media.width / media.height - ratio) < 0.02 && media.width <= source + 1 && media.width > 100
        && media.left >= -1 && media.right <= innerWidth + 1 && caption.left >= -1 && caption.right <= innerWidth + 1;
      return ok ? [] : [[(item as HTMLElement).dataset.photoId, media.width, media.height, caption.left, caption.right]];
    }));
    expect(wrong).toEqual([]);
  });
}

test("on a phone the dock opens the filters and gives the focus back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/archive");
  const open = page.getByRole("button", { name: /^Filtros/ });
  await expect(open).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: 2000, behavior: "instant" }));
  await open.click();
  const drawer = page.getByRole("dialog", { name: "Filtros", exact: true });
  await expect(drawer).toBeVisible();
  for (const box of await drawer.getByRole("button").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await drawer.getByRole("button", { name: /Paisaje/ }).click();
  await drawer.getByRole("button", { name: "Ver 13 resultados" }).click();
  await expect(page.locator("[data-archive-item]").first()).toBeInViewport();
});

test("without JavaScript the table links every photograph", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/es/archive");
  await expect(page.locator('[data-sheet-photo][tabindex="0"]')).toHaveCount(46);
  await expect(page.locator("[data-archive-item]")).toHaveCount(12);
  await expect(page.locator("[data-archive-item] img").first()).toBeVisible();
  await context.close();
});

test("a print already on screen is never taken away to arrive", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 823 });
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { seenOpacity: seen });
    const watch = () => {
      const print = document.querySelector("[data-archive-item]");
      if (print) seen.push(Number(getComputedStyle(print).opacity));
      requestAnimationFrame(watch);
    };
    watch();
  });
  await page.goto("/es/archive");
  // The ones below still arrive, which also says the motion is running.
  await expect(page.locator("[data-archive-item][style*='opacity: 0']").first()).toBeAttached();
  await page.waitForTimeout(600);
  const seen = await page.evaluate(() => (window as unknown as { seenOpacity: number[] }).seenOpacity);
  expect(seen.length).toBeGreaterThan(0);
  expect(Math.min(...seen)).toBe(1);
});
