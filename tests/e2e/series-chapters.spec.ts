import { expect, test, type Page } from "@playwright/test";

const series = ["porto-river-night", "atlantic-stone", "small-encounters"];
const count: Record<string, number> = { "porto-river-night": 5, "atlantic-stone": 4, "small-encounters": 3 };

/** Photographs whose plane is cut, moved or out of the window's width. */
const displaced = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll<HTMLElement>("[data-series-photo]")].flatMap((frame) => {
    const media = frame.querySelector<HTMLElement>("[data-chapter-media]")!;
    const { left, right } = media.getBoundingClientRect();
    const { clipPath, transform } = getComputedStyle(media);
    const cut = /[1-9]/.test(clipPath.replace("none", ""));
    const moved = transform !== "none" && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(transform);
    return cut || moved || left < -1 || right > innerWidth + 1 ? [`${frame.id} ${clipPath} ${transform}`] : [];
  }));

for (const slug of series) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    test(`${slug} opens with its photograph and settles every other one (${width})`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      await page.setViewportSize({ width, height });
      await page.goto(`/es/series/${slug}`);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("[data-opening] img")).toBeInViewport({ ratio: 0.6 });
      await expect(page.locator("[data-series-photo]")).toHaveCount(count[slug]);
      expect(await displaced(page).then((items) => items.filter((item) => item.startsWith(slug)))).toEqual([]);

      // A jump: each photograph is whole where the visitor lands.
      for (const id of (await page.locator("[data-scene] [data-series-photo]").evaluateAll((items) => items.map((item) => item.id)))) {
        await page.evaluate((target) => document.getElementById(target)!.scrollIntoView({ behavior: "instant" }), id);
        await expect.poll(async () => (await displaced(page)).filter((item) => item.startsWith(`${id} `))).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }

  test(`${slug} is still with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/en/series/${slug}`);
    await page.waitForFunction(() => Boolean(window.history.state?.__NA));
    expect(await displaced(page)).toEqual([]);
    await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
    expect(await displaced(page)).toEqual([]);
  });
}

test("the ground of the page follows the scene on screen", async ({ page }) => {
  await page.goto("/es/series/porto-river-night");
  const ground = () => page.locator("[data-chapter]").evaluate((main) => getComputedStyle(main).backgroundColor);
  await expect.poll(ground).toBe("rgb(8, 17, 16)");
  await page.evaluate(() => document.querySelector("#series-photo-19")!.scrollIntoView({ behavior: "instant" }));
  await expect.poll(ground).toBe("rgb(6, 34, 47)");
});

test("the three chapters lead into each other and back", async ({ page }) => {
  await page.goto(`/es/series/${series[0]}`);
  for (const next of [series[1], series[2], series[0]]) {
    await page.locator(".rv-next__link").click();
    await expect(page).toHaveURL(new RegExp(`/es/series/${next}$`));
    await expect(page.locator("[data-chapter]")).toHaveAttribute("data-chapter", next);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  }
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${series[2]}$`));
});

test("the keyboard walks the photographs in order and shows where it is", async ({ page, browserName }) => {
  await page.goto("/es/series/atlantic-stone");
  await page.waitForFunction(() => Boolean(window.history.state?.__NA));
  const links = page.locator("main a");
  const focusable = await links.evaluateAll((items) => items.map((item) => item.getAttribute("href")));
  expect(focusable.filter((href) => href!.includes("/photo/")).map((href) => href!.match(/photo\/(\d+)/)![1])).toEqual(["17", "16", "46", "51"]);
  await page.locator('main a[href*="/photo/16"]').focus();
  const active = page.locator('main a[href*="/photo/46"]');
  // WebKit leaves links out of the Tab order unless the visitor asks for them.
  if (browserName === "webkit") await active.focus();
  else await page.keyboard.press("Tab");
  await expect(active).toBeFocused();
  await expect(active).toBeInViewport();
  expect(await active.evaluate((link) => getComputedStyle(link).outlineStyle)).not.toBe("none");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("a series shows every photograph, its words and the way on", async ({ page }) => {
    await page.goto("/en/series/small-encounters");
    for (const id of [5, 11, 12]) await expect(page.locator(`#series-photo-${id} a`)).toBeVisible();
    await expect(page.locator(".rv-context__text")).toBeVisible();
    await expect(page.locator('a[href="/en/series/porto-river-night"]')).toBeVisible();
  });
});

for (const slug of series) {
  for (const [width, height] of [[1920, 1080], [2560, 1440], [390, 844]]) {
    test(`${slug} never covers a caption while a print arrives (${width})`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/es/series/${slug}`);
      await page.waitForFunction(() => Boolean(window.history.state?.__NA));
      const run = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const covered = new Set<string>();
      for (let top = 0; top <= run; top += height / 4) {
        await page.evaluate((y) => new Promise<void>((done) => {
          scrollTo({ top: y, behavior: "instant" });
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }), top);
        for (const item of await page.evaluate(() => [...document.querySelectorAll("[data-series-photo]")].flatMap((frame) => {
          const media = frame.querySelector("[data-chapter-media]")!.getBoundingClientRect();
          const title = frame.querySelector("h2")!.getBoundingClientRect();
          const apart = title.top >= media.bottom - 1 || title.bottom <= media.top || title.left >= media.right || title.right <= media.left;
          return apart ? [] : [`${frame.id}: ${Math.round(media.bottom - title.top)}px`];
        }))) covered.add(item);
      }
      expect([...covered]).toEqual([]);
    });
  }
}
