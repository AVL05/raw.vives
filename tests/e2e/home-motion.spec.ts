import { expect, test } from "@playwright/test";

// The chapter title holds a link stretched over the whole chapter. Moving the
// title shrinks that link while it animates and shifts it back afterwards.
for (const locale of ["es", "en"]) {
  test(`series chapters stay clickable and do not shift while they arrive (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.addInitScript(() => {
      const state = window as unknown as { shifted: number };
      state.shifted = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
          if (!entry.hadRecentInput) state.shifted += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(`/${locale}`);
    await expect(page.locator("#main-content[data-cine]")).toHaveCount(1);

    const chapters = page.locator(".rv-chap");
    await expect(chapters).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      const chapter = chapters.nth(index);
      // Bring the chapter close first so it is wired while still out of view.
      await chapter.evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - innerHeight * 1.5));
      await page.waitForTimeout(300);
      await chapter.evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - 80));
      await page.waitForTimeout(100);
      // A photograph, not the title: the link has to reach the whole composition.
      const linked = await chapter.evaluate((element) => {
        const box = element.querySelector(".rv-chap__stage, .rv-chap__row, .rv-chap__frame")!.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, Math.min(box.top + box.height / 2, innerHeight - 20));
        return Boolean(hit?.closest("a.rv-chap__link"));
      });
      expect(linked, `chapter ${index + 1} is a link while it arrives`).toBe(true);
      await page.waitForTimeout(1800);
    }

    expect(await page.evaluate(() => (window as unknown as { shifted: number }).shifted)).toBeLessThan(0.01);
  });
}

// Camera moves may crop while a photograph arrives or leaves, never where it is read.
test("every photograph of the journey is whole where it is read", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es");
  await expect(page.locator("#main-content[data-cine]")).toHaveCount(1);

  const scenes = page.locator(".rv-scene");
  await expect(scenes).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const scene = scenes.nth(index);
    // The held scene is read at the end of its run, the others when centred.
    const read = () => scene.evaluate((element) => {
      const held = element.getAttribute("data-composition") === "monumental";
      const box = (held ? element : element.querySelector(".rv-act-photo")!).getBoundingClientRect();
      scrollTo(0, scrollY + (held ? box.bottom - innerHeight : box.top + box.height / 2 - innerHeight / 2));
    });
    await read();
    await page.waitForTimeout(400);
    await read();
    await expect
      .poll(() => scene.locator(".rv-act-photo img").evaluate((image) => {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(image).transform);
        return Math.max(Math.abs(Math.hypot(matrix.a, matrix.b) - 1), Math.abs(matrix.b));
      }), { message: `scene ${index + 1} is at scale 1 and level` })
      .toBeLessThan(0.005);
  }
});
