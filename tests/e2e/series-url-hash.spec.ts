import { expect, test, type Page } from "@playwright/test";

// The fragment is whatever the visitor, or whoever wrote the link, typed. On a
// series page it names a photograph by id: it is never a CSS selector, and one
// that names nothing is ignored.

test.use({ viewport: { width: 1440, height: 900 } });

const series = "porto-river-night";

const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

/** Hydrated and two frames on: an error thrown by an effect would have replaced the page by now. */
const ready = async (page: Page) => {
  await page.waitForFunction(() => Boolean(window.history.state?.__NA));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator("#main-content h1")).toBeVisible();
};

const open = async (page: Page, url: string) => {
  await page.goto("about:blank");
  await page.goto(url);
  await ready(page);
};

const hash = (page: Page) => page.evaluate(() => window.location.hash);
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? "");

/** A photograph well below the fold, so that landing on it is visible in the scroll. */
const thirdPhotoId = async (page: Page) => {
  await open(page, `/es/series/${series}`);
  const id = await page.locator("[data-series-photo]").nth(2).getAttribute("id");
  return id!.replace("series-photo-", "");
};

for (const locale of ["es", "en"]) {
  test(`the ${locale} series page survives fragments that name no photograph`, async ({ page }) => {
    const errors = collectErrors(page);
    const id = await thirdPhotoId(page);
    const fragments = [
      "#", "#%FF", "#series-photo-%FF", "#series-photo-%", "#series-photo-%C3%28",
      "#series-photo-(", "#series-photo-[", "#series-photo-]", "#series-photo-:x", "#series-photo-.", '#series-photo-"',
      "#series-photo-%20", "#series-photo-%C3%B1", "#series-photo-999999", `#series-photo-${id}.rv-essay-frame`,
    ];
    for (const fragment of fragments) {
      await open(page, `/${locale}/series/${series}${fragment}`);
      expect(await focusedId(page), fragment).not.toContain("series-photo-");
      expect(await scrollY(page), fragment).toBe(0);
    }
    expect(errors).toEqual([]);
  });

  test(`a valid anchor focuses its photograph on the ${locale} series page`, async ({ page }) => {
    const errors = collectErrors(page);
    const id = await thirdPhotoId(page);
    for (const fragment of [`#series-photo-${id}`, `#series%2Dphoto%2D${id}`]) {
      await open(page, `/${locale}/series/${series}${fragment}`);
      const photo = page.locator(`#series-photo-${id}`);
      await expect(photo, fragment).toBeFocused();
      await expect(photo, fragment).toBeInViewport();
      expect(await scrollY(page), fragment).toBeGreaterThan(500);
    }
    expect(errors).toEqual([]);
  });
}

test("the locale link of a series page drops a malformed fragment and keeps a valid one", async ({ page }) => {
  const errors = collectErrors(page);
  const id = await thirdPhotoId(page);

  await open(page, `/es/series/${series}#series-photo-%FF`);
  await page.locator('header a[hreflang="en"]').click();
  await expect(page).toHaveURL(new RegExp(`/en/series/${series}$`));
  await ready(page);

  await open(page, `/es/series/${series}#series-photo-${id}`);
  await page.locator('footer a[hreflang="en"]').click();
  await expect(page).toHaveURL(new RegExp(`/en/series/${series}#series-photo-${id}$`));
  await ready(page);
  await expect(page.locator(`#series-photo-${id}`)).toBeInViewport();
  expect(errors).toEqual([]);
});

test("returning to a series restores focus and scroll, also through a malformed entry", async ({ page }) => {
  const errors = collectErrors(page);
  const id = await thirdPhotoId(page);
  await open(page, `/es/series/${series}#series-photo-%FF`);

  const link = page.locator(`#series-photo-${id} a`);
  await link.scrollIntoViewIfNeeded();
  await link.focus();
  const before = await scrollY(page);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/es/photo/${id}\\?series=${series}$`));

  // Browser back: the malformed entry is restored where it was.
  await page.goBack();
  await ready(page);
  expect(await hash(page)).toBe("#series-photo-%FF");
  await expect.poll(async () => Math.abs((await scrollY(page)) - before)).toBeLessThanOrEqual(1);

  // The return link of the photograph: a valid anchor, so its photograph takes focus.
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`/es/photo/${id}`));
  await page.locator(`a[href="/es/series/${series}#series-photo-${id}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`#series-photo-${id}$`));
  await ready(page);
  await expect(page.locator(`#series-photo-${id}`)).toBeFocused();
  await expect(page.locator(`#series-photo-${id}`)).toBeInViewport();
  expect(errors).toEqual([]);
});

// Control: the archive never turned the fragment into a selector.
for (const locale of ["es", "en"]) {
  test(`the ${locale} archive survives a malformed fragment through history`, async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, `/${locale}/archive#%FF`);

    const link = page.locator('[data-archive-item] a[href*="/photo/"]').nth(3);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/photo/`));
    await page.goBack();
    await ready(page);
    expect(await hash(page)).toBe("#%FF");

    await page.locator(`header a[hreflang="${locale === "es" ? "en" : "es"}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/${locale === "es" ? "en" : "es"}/archive$`));
    await ready(page);
    expect(errors).toEqual([]);
  });
}
