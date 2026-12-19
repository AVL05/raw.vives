import { expect, test, type Page } from "@playwright/test";

// Archive position restoration, checked per motion mode. `no-preference` runs
// with Lenis (smooth scroll, +80px anchor offset); `reduce` uses native scroll.
//
// Tolerance: the restored coordinate is an integer taken from the same layout
// the page was left in, so the browser must land on it to within the
// sub-pixel rounding of scrollY (±1px). Anything larger is a real deviation.
const TOLERANCE = 1;
const ARCHIVE_URL = "/es/archive?page=2&sort=newest";

type Restored = { storedPosition: number; photoId: string; historyLength: number };

/**
 * Leaves the archive through a photograph and comes back. `via: "router"` is
 * the visitor's click on the return link (a client navigation, where Next may
 * still run a late hash scroll); `via: "load"` reopens the archive URL as a
 * document load with the saved context, so no router work is pending and the
 * restoration guard is deterministically still armed afterwards.
 */
async function leaveAndReturn(page: Page, { via = "router" }: { via?: "router" | "load" } = {}): Promise<Restored> {
  await page.goto(ARCHIVE_URL);
  await expect(page.locator("[data-archive-item]")).toHaveCount(20);
  const photo = page.locator("[data-archive-item]").nth(14);
  const photoId = (await photo.getAttribute("data-photo-id"))!;
  await photo.locator("a").scrollIntoViewIfNeeded();
  await photo.locator("a").click();
  await expect(page).toHaveURL(/\/es\/photo\//);
  await page.reload();
  const back = page.locator('a[href$="#archive"]').first();
  await expect(back).toBeVisible();
  const storedPosition = await page.evaluate(
    () => JSON.parse(sessionStorage.getItem("raw-vives:archive-context:es")!).scrollY as number,
  );
  const historyLength = await page.evaluate(() => history.length);
  if (via === "router") await back.click();
  else await page.goto(`${ARCHIVE_URL.replace("page=2&sort=newest", "sort=newest&page=2")}#archive`);
  await expect(page.locator("[data-archive-item]")).toHaveCount(20);
  await expect(page.locator(`#archive-photo-${photoId} a`)).toBeFocused();
  return { storedPosition, photoId, historyLength };
}

/**
 * The router's own hash scroll: a navigation that only changes the hash to
 * the section's id, with Next's default scroll behaviour. Next scrolls the
 * #archive element into view when it commits, exactly like its late patch.
 */
async function routerHashScroll(page: Page) {
  const push = (hash: string) =>
    page.evaluate((target) => {
      const { pathname, search } = location;
      (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(`${pathname}${search}${target}`);
    }, hash);
  await push("#restoration-probe");
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#restoration-probe");
  await push("#archive");
}

/** Resolves once scrollY has not changed for 10 consecutive frames (e.g. Lenis' wheel easing has finished). */
const settled = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let last = window.scrollY;
        let still = 0;
        const frame = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still >= 10) resolve(last);
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
  );

/** Counts calls that reach the native Element.scrollIntoView (a swallowed call never does). */
async function spyNativeScrollIntoView(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __nativeSiv: string[] };
    w.__nativeSiv = [];
    const native = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element, ...args: Parameters<Element["scrollIntoView"]>) {
      w.__nativeSiv.push(this.id);
      return native.apply(this, args);
    };
  });
  return () => page.evaluate(() => (window as unknown as { __nativeSiv: string[] }).__nativeSiv.filter((id) => id === "archive").length);
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

for (const mode of ["reduce", "no-preference"] as const) {
  test.describe(`archive restoration (${mode})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: mode });
    });

    test("restores the exact stored coordinate and keeps it through late router work", async ({ page }) => {
      const { storedPosition } = await leaveAndReturn(page);
      await expect.poll(() => scrollY(page)).toBeGreaterThan(storedPosition - TOLERANCE - 0.01);
      await expect.poll(() => scrollY(page)).toBeLessThan(storedPosition + TOLERANCE + 0.01);
      await page.waitForLoadState("networkidle");
      expect(Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
    });

    test("a router hash scroll after the restoration finished is swallowed once", async ({ page }) => {
      const { storedPosition } = await leaveAndReturn(page, { via: "load" });
      await expect.poll(async () => Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
      const armed = () => page.evaluate(() => Object.hasOwn(document.getElementById("archive")!, "scrollIntoView"));
      expect(await armed()).toBe(true);
      // The router's own hash scroll: a navigation to the section's #hash with default scroll behaviour.
      await routerHashScroll(page);
      await expect.poll(armed).toBe(false);
      await page.waitForLoadState("networkidle");
      expect(Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
      // The guard is spent: a second hash scroll is a legitimate one and reaches the browser.
      const nativeCalls = await spyNativeScrollIntoView(page);
      await routerHashScroll(page);
      await expect.poll(nativeCalls).toBe(1);
    });

    test("programmatic focus on another link scrolls it into view and stays there", async ({ page }) => {
      const { storedPosition } = await leaveAndReturn(page);
      await expect.poll(async () => Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
      const other = page.locator("[data-archive-item] a").nth(2);
      await other.evaluate((element) => (element as HTMLElement).focus());
      await expect(other).toBeFocused();
      await page.waitForLoadState("networkidle");
      await expect(other).toBeInViewport();
      const box = (await other.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      expect(await scrollY(page)).toBeLessThan(storedPosition - 100);
    });

    test("legitimate scrolls after the restoration are respected", async ({ page }) => {
      const { storedPosition } = await leaveAndReturn(page);
      await expect.poll(async () => Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
      await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
      await page.waitForLoadState("networkidle");
      expect(Math.abs((await scrollY(page)) - 300)).toBeLessThanOrEqual(TOLERANCE);
      await page.mouse.move(400, 400);
      await page.mouse.wheel(0, 500);
      const afterWheel = await settled(page);
      expect(afterWheel).toBeGreaterThan(700);
      await page.waitForLoadState("networkidle");
      expect(Math.abs((await scrollY(page)) - afterWheel)).toBeLessThanOrEqual(TOLERANCE);
    });

    test("releases the hash-scroll guard on the first visitor input", async ({ page }) => {
      const { storedPosition } = await leaveAndReturn(page);
      await expect.poll(async () => Math.abs((await scrollY(page)) - storedPosition)).toBeLessThanOrEqual(TOLERANCE);
      await page.mouse.move(400, 400);
      await page.mouse.wheel(0, 200);
      expect(await settled(page)).toBeGreaterThan(storedPosition + 100);
      expect(await page.evaluate(() => Object.hasOwn(document.getElementById("archive")!, "scrollIntoView"))).toBe(false);
      const nativeCalls = await spyNativeScrollIntoView(page);
      await page.evaluate(() => document.getElementById("archive")!.scrollIntoView());
      expect(await nativeCalls()).toBe(1);
    });

    test("keeps filters, loaded batch, history and return focus", async ({ page }) => {
      const { photoId, historyLength } = await leaveAndReturn(page);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL(/\/es\/archive\?(sort=newest&page=2|page=2&sort=newest)#archive$/);
      await expect(page.locator("[data-archive-item]")).toHaveCount(20);
      await expect(page.locator(`#archive-photo-${photoId} a`)).toBeFocused();
      expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
      await page.goBack();
      await expect(page).toHaveURL(/\/es\/photo\//);
    });
  });
}
