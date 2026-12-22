import { expect, test, type Page } from "@playwright/test";

// A fragment is whatever the visitor, or whoever wrote the link, typed. One
// that cannot be percent-decoded must not take the home down, on load or on
// any navigation that carries it; valid anchors keep working.

test.use({ viewport: { width: 1440, height: 900 } });

const malformed = ["#%FF", "#%", "#%E0%A4%A", "#%C3%28", "#selected-work%"];

const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

/** Hydrated and two frames on: an error thrown by an effect would have replaced the page by now. */
const home = async (page: Page) => {
  await page.waitForFunction(() => Boolean(window.history.state?.__NA));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(page.locator("#main-content #hero")).toBeVisible();
};

const hash = (page: Page) => page.evaluate(() => window.location.hash);
const top = (page: Page, id: string) => page.locator(`#${id}`).evaluate((element) => Math.round(element.getBoundingClientRect().top));
const journeyLink = (page: Page) => page.locator('#selected-work a[href*="/photo/"]').first();

for (const locale of ["es", "en"]) {
  test(`the ${locale} home survives a fragment that cannot be decoded`, async ({ page }) => {
    const errors = collectErrors(page);
    for (const fragment of malformed) {
      await page.goto("about:blank");
      await page.goto(`/${locale}${fragment}`);
      await home(page);
      expect(await page.evaluate(() => window.scrollY), fragment).toBe(0);
    }
    expect(errors).toEqual([]);
  });

  test(`valid anchors of the ${locale} home still land on their act`, async ({ page }) => {
    const errors = collectErrors(page);
    for (const fragment of ["#selected-work", "#selected%2Dwork"]) {
      await page.goto("about:blank");
      await page.goto(`/${locale}${fragment}`);
      await home(page);
      await expect.poll(() => page.evaluate(() => window.scrollY), { message: fragment }).toBeGreaterThan(1000);
      await expect.poll(async () => Math.abs(await top(page, "selected-work")), { message: fragment }).toBeLessThanOrEqual(100);
    }
    for (const fragment of ["#", "#no-such-act", "#a%20b"]) {
      await page.goto("about:blank");
      await page.goto(`/${locale}${fragment}`);
      await home(page);
      expect(await page.evaluate(() => window.scrollY), fragment).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}

// The locale links copy the current fragment, and the router decodes it.
for (const area of ["header", "footer"]) {
  test(`the ${area} locale link leaves a malformed fragment behind`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/es#%FF");
    await home(page);
    await page.locator(`${area} a[hreflang="en"]`).click();

    await expect(page).toHaveURL(/\/en$/);
    await home(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect(errors).toEqual([]);
  });
}

test("the locale link keeps a valid anchor", async ({ page }) => {
  await page.goto("/es#selected-work");
  await home(page);
  await page.locator('footer a[hreflang="en"]').click();
  await expect(page).toHaveURL(/\/en#selected-work$/);
  await home(page);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`history with a malformed fragment restores focus and scroll (motion ${reducedMotion})`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion });
    await page.goto("/es#%FF");
    await home(page);
    const link = journeyLink(page);
    await link.scrollIntoViewIfNeeded();
    await link.focus();
    const before = await page.evaluate(() => Math.round(window.scrollY));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/es\/photo\//);

    await page.goBack();
    await home(page);
    expect(await hash(page)).toBe("#%FF");
    await expect(journeyLink(page)).toBeFocused();
    await expect.poll(async () => Math.abs((await page.evaluate(() => Math.round(window.scrollY))) - before)).toBeLessThanOrEqual(1);

    // Between a valid anchor and the malformed entry, both ways.
    await page.locator('header a[href="/es#contact"]').click();
    await expect.poll(() => hash(page)).toBe("#contact");
    await page.goBack();
    await expect.poll(() => hash(page)).toBe("#%FF");
    await home(page);
    await page.goForward();
    await expect.poll(() => hash(page)).toBe("#contact");
    await home(page);
    expect(errors).toEqual([]);
  });
}
