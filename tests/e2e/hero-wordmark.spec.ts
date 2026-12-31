import { expect, test } from "@playwright/test";
import sharp from "sharp";

// The wordmark hides behind the range as the page scrolls. On wide windows the
// photograph is taller than the window, and a sink measured in window heights
// left the dot of the "i" hanging over the mountain.
for (const [width, height] of [[1440, 900], [1920, 1080], [2560, 1080], [844, 390], [390, 844]]) {
  test(`no piece of the wordmark is left over the range at ${width}×${height}`, async ({ page }) => {
    // Without a GPU the silhouette filter repaints slowly.
    test.slow();
    await page.setViewportSize({ width, height });
    await page.goto("/es");
    await expect(page.locator("#hero")).toHaveAttribute("data-occlusion", "on");
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });

    /** Pixels the wordmark changes on screen at this share of the hero's run. */
    const drawn = async (progress: number) => {
      await page.evaluate((share) => {
        const hero = document.querySelector<HTMLElement>("#hero")!;
        scrollTo({ top: (hero.offsetHeight - innerHeight) * share, behavior: "instant" });
      }, progress);
      await page.waitForTimeout(250);
      const shot = async (visibility: string) => {
        await page.locator(".rv-sig__word").evaluate((word, value) => { word.style.visibility = value; }, visibility);
        return sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
      };
      const [withWord, without] = [await shot("visible"), await shot("hidden")];
      let changed = 0;
      for (let at = 0; at < withWord.length; at += 3) if (Math.abs(withWord[at] - without[at]) > 24) changed += 1;
      return changed / (width * height);
    };

    expect(await drawn(0)).toBeGreaterThan(0.01);
    expect(await drawn(0.66)).toBeLessThan(0.0002);
  });
}
