import { expect, test, type Page } from "@playwright/test";

// A visit belongs to the history entries it went through. Opening the address
// of a photograph seen before is another visit, with nothing to go back to.
test.use({ viewport: { width: 1440, height: 900 } });

const back = (page: Page) => page.locator(".rv-room__trail a").first();
const viewer = (page: Page) => expect(page.locator('.rv-room[data-ready="true"]')).toBeVisible();
const path = (page: Page) => new URL(page.url()).pathname;
const y = (page: Page) => page.evaluate(() => Math.round(scrollY));

async function next(page: Page) {
  const before = page.url();
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(before);
  await viewer(page);
}

/** Archive filtered by landscape, a deep print, the following photograph. */
async function walk(page: Page) {
  await page.goto("/es/archive?category=paisaje");
  await expect(page.getByText("13 fotografías", { exact: true }).first()).toBeAttached();
  await page.locator('article a[href*="/photo/"]').nth(8).click();
  await expect(page).toHaveURL(/\/photo\//);
  await viewer(page);
  const first = path(page);
  await next(page);
  return { first, second: path(page) };
}
const filtered = "/es/archive?category=paisaje#archive";

async function expectFreshVisit(page: Page) {
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", "/es/archive");
  await back(page).click();
  await expect(page).toHaveURL(/\/es\/archive$/);
  await expect(page.getByText("46 fotografías", { exact: true }).first()).toBeAttached();
  await page.waitForTimeout(500);
  expect(await y(page)).toBe(0);
  expect(await page.evaluate(() => document.activeElement?.matches('a[href*="/photo/"]'))).toBe(false);
}

test("after closing a visit, the address of a seen photograph starts another", async ({ page }) => {
  const { first } = await walk(page);
  await back(page).click();
  await expect(page).toHaveURL(new RegExp("category=paisaje#archive$"));
  await expect.poll(() => y(page)).toBeGreaterThan(1000);
  await page.goto(first);
  await expectFreshVisit(page);
});

test("after closing a visit from the home, too", async ({ page }) => {
  await page.goto("/es");
  await page.locator('#selected-work a[href*="/photo/"]').first().click();
  await expect(page).toHaveURL(/\/photo\//);
  await viewer(page);
  const first = path(page);
  await next(page);
  await back(page).click();
  await expect(page).toHaveURL(/\/es#selected-work$/);
  await page.goto(first);
  await expectFreshVisit(page);
});

test("an address typed in the middle of a visit does not join it, and history still does", async ({ page }) => {
  const { first, second } = await walk(page);
  await page.goto(first);
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", "/es/archive");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(second));
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", filtered);
  await back(page).click();
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("href") ?? "")).toContain(second);
  await expect.poll(() => y(page)).toBeGreaterThan(1000);
});

test("an unfiltered archive left open does not lend its position", async ({ page }) => {
  await page.goto("/es/archive");
  await page.locator('article a[href*="/photo/"]').nth(8).click();
  await expect(page).toHaveURL(/\/photo\//);
  await viewer(page);
  await page.goto("/es/photo/66");
  await expectFreshVisit(page);
});

test("back, forward and reload keep each entry in its visit", async ({ page }) => {
  const { first, second } = await walk(page);
  for (let i = 0; i < 2; i += 1) {
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(first));
    await expect(back(page)).toHaveAttribute("href", filtered);
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(second));
    await expect(back(page)).toHaveAttribute("href", filtered);
  }
  await page.reload();
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", filtered);
  // language: the same visit in another tongue, and back
  await page.locator('header a[hreflang="en"]').first().click();
  await expect(page).toHaveURL(/\/en\/photo\//);
  await expect(back(page)).toHaveAttribute("href", "/en/archive?category=paisaje#archive");
  await next(page);
  await page.reload();
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", "/en/archive?category=paisaje#archive");
  await back(page).click();
  await expect.poll(() => y(page)).toBeGreaterThan(1000);
});

test("the skip link and a reload stay in the visit", async ({ page }) => {
  await walk(page);
  await page.evaluate(() => { location.hash = "main-content"; });
  await page.reload();
  await viewer(page);
  await expect(back(page)).toHaveAttribute("href", filtered);
});

test("a direct visit has the archive to go back to", async ({ page }) => {
  await page.goto("/es/photo/21");
  await viewer(page);
  await next(page);
  await page.goBack();
  await expect(page).toHaveURL(/photo\/21$/);
  await expectFreshVisit(page);
});
