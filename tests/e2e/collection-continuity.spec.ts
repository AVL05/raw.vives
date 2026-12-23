import { expect, test, type Page } from "@playwright/test";

// The four experiences as one visit: whatever the way through the photographs,
// the way back leads to where it started.
test.use({ viewport: { width: 1440, height: 900 } });

const viewer = (page: Page) => page.locator('.rv-room[data-ready="true"]');
const backLink = (page: Page) => page.locator(".rv-room__trail a").first();
const open = async (page: Page, link: string, index: number) => {
  const target = page.locator(link).nth(index);
  await target.scrollIntoViewIfNeeded();
  await target.click();
  await expect(page).toHaveURL(/\/photo\/\d+/);
  await expect(viewer(page)).toBeVisible();
};
const next = async (page: Page) => {
  const before = page.url();
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(before);
  await expect(viewer(page)).toBeVisible();
};
const focusInView = (page: Page) => page.evaluate(() => {
  const active = document.activeElement;
  if (!active?.matches('a[href*="/photo/"]')) return false;
  const box = active.getBoundingClientRect();
  return box.bottom > 0 && box.top < innerHeight;
});

test("from the home, history and language keep the way back to the same act", async ({ page }) => {
  await page.goto("/es");
  await open(page, '#selected-work a[href*="/photo/"]', 0);
  await expect(backLink(page)).toHaveAttribute("href", "/es#selected-work");
  const first = new URL(page.url()).pathname;
  await next(page);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${first}$`));
  await expect(backLink(page)).toHaveAttribute("href", "/es#selected-work");

  await page.locator('header a[hreflang="en"]').first().click();
  await expect(page).toHaveURL(/\/en\/photo\//);
  await expect(backLink(page)).toHaveAttribute("href", "/en#selected-work");
  await next(page);
  await backLink(page).click();
  await expect(page).toHaveURL(/\/en#selected-work$/);
  await expect.poll(() => focusInView(page)).toBe(true);
});

test("from the archive, moving on returns to a print that is on screen", async ({ page }) => {
  await page.goto("/es/archive?category=paisaje");
  // the filter of the address is applied after loading
  await expect(page.getByText("13 fotografías", { exact: true }).first()).toBeAttached();
  // deeper than the photograph's page is tall
  await open(page, 'article a[href*="/photo/"]', 5);
  const left = await page.evaluate(() => Number(JSON.parse(sessionStorage.getItem("raw-vives:archive-context:es")!).scrollY));
  await backLink(page).click();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(Math.round(left));
  await page.goBack();
  await expect(viewer(page)).toBeVisible();
  for (let i = 0; i < 5; i += 1) await next(page);
  const last = new URL(page.url()).pathname;
  await page.locator('header a[hreflang="en"]').first().click();
  await expect(backLink(page)).toHaveAttribute("href", "/en/archive?category=paisaje#archive");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(last));
  await backLink(page).click();
  await expect(page).toHaveURL(/\/es\/archive\?category=paisaje#archive$/);
  await expect.poll(() => focusInView(page)).toBe(true);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("href"))).toContain(last);
});

test("beyond the loaded prints, the archive returns to the one that was opened", async ({ page }) => {
  await page.goto("/es/archive");
  await open(page, 'article a[href*="/photo/"]', 10);
  const opened = new URL(page.url()).pathname;
  for (let i = 0; i < 18; i += 1) await next(page);
  await backLink(page).click();
  await expect(page).toHaveURL(/\/es\/archive#archive$/);
  await expect.poll(() => focusInView(page)).toBe(true);
  expect(await page.evaluate(() => document.activeElement?.getAttribute("href"))).toContain(opened);
});

test("the header stays while the pages change", async ({ page }) => {
  await page.goto("/es/archive");
  // its own arrival, once per visit
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const header = document.querySelector("header");
      if (header) seen.push(Number(getComputedStyle(header).opacity));
      requestAnimationFrame(look);
    };
    look();
  });
  await page.locator('header a[href="/es/series"]').click();
  await expect(page).toHaveURL(/\/es\/series$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => Math.min(...(window as unknown as { seen: number[] }).seen))).toBe(1);
});
