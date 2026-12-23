import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";

// The home header has no background of its own over the E1 photograph, whose
// sky is light there: its text must hold WCAG AA against what is really behind.

const luminance = (rgb: number[]) => rgb
  .map((value) => value / 255)
  .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  .reduce((sum, value, channel) => sum + value * [0.2126, 0.7152, 0.0722][channel]!, 0);

const contrast = (a: number[], b: number[]) => {
  const [first, second] = [luminance(a), luminance(b)];
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
};

/** Each visible header text against the worst pixel behind it, with its AA threshold. */
async function headerContrast(page: Page) {
  const texts = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("header a, header button")]
    .filter((element) => element.getClientRects().length > 0 && element.textContent?.trim())
    .map((element) => {
      const leaf = element.querySelector<HTMLElement>(":scope > span:only-child") ?? element;
      const range = document.createRange();
      range.selectNodeContents(leaf);
      const { x, y, width, height } = range.getBoundingClientRect();
      const style = getComputedStyle(leaf);
      const large = parseFloat(style.fontSize) >= 24;
      return { text: element.textContent!.trim(), color: style.color, box: { x, y, width, height }, need: large ? 3 : 4.5 };
    }));
  const hidden = await page.addStyleTag({ content: "header a, header button, header a *, header button * { visibility: hidden !important; transition: none !important; }" });
  const background = await sharp(await page.screenshot({ scale: "css" })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  await hidden.evaluate((node) => (node as Element).remove());

  return texts.map(({ text, color, box, need }) => {
    const foreground = color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    let worst = 21;
    for (let y = Math.ceil(box.y); y < box.y + box.height; y++) {
      for (let x = Math.ceil(box.x); x < box.x + box.width; x++) {
        const index = (y * background.info.width + x) * 3;
        worst = Math.min(worst, contrast(foreground, [...background.data.subarray(index, index + 3)]));
      }
    }
    return { text, need, worst: Number(worst.toFixed(2)) };
  });
}

const failures = async (page: Page) => (await headerContrast(page)).filter(({ worst, need }) => worst < need);

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 920, height: 390 }]) {
  for (const locale of ["es", "en"]) {
    test(`header text is legible on the ${locale} home at ${viewport.width}×${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}`);
      const header = page.locator("header");
      const photograph = page.locator("#hero .rv-sig__layer--base img");
      await expect(photograph).toHaveJSProperty("complete", true);
      await expect(header).toHaveCSS("opacity", "1");
      await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      expect(await failures(page)).toEqual([]);

      // The last position at which the header is still transparent.
      await page.evaluate(() => window.scrollTo({ top: 32, behavior: "instant" }));
      expect(await failures(page)).toEqual([]);

      await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
      await expect(header).toHaveCSS("background-color", "rgb(0, 0, 0)");
      expect(await failures(page)).toEqual([]);

      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      expect(await failures(page)).toEqual([]);
    });
  }
}
