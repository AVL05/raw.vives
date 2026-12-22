import { expect, test, type Page } from "@playwright/test";

// Coming back with the browser's Back button: the scroll is the browser's job,
// the focus has to return to the link that was used to leave.

test.use({ viewport: { width: 1440, height: 900 } });

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

const journeyLink = (page: Page) => page.locator('#selected-work a[href*="/photo/"]').first();
const heroLink = (page: Page) => page.locator('#hero a[href*="/photo/"]');

/** Waits until the home has stopped moving, so positions can be compared. */
async function settle(page: Page) {
  let last = -1;
  await expect.poll(async () => {
    const current = await scrollY(page);
    const still = current === last;
    last = current;
    return still;
  }, { intervals: [250] }).toBe(true);
  return last;
}

async function leaveAndGoBack(page: Page, link: ReturnType<typeof journeyLink>, how: "keyboard" | "pointer") {
  await link.scrollIntoViewIfNeeded();
  if (how === "keyboard") await link.focus();
  const before = await settle(page);
  if (how === "keyboard") await page.keyboard.press("Enter");
  else await link.click();
  await expect(page).toHaveURL(/\/photo\//);
  await page.goBack();
  await expect(page).toHaveURL(/\/(es|en)$/);
  return before;
}

// With motion a photograph opens as a new document; without it, on the client.
for (const reducedMotion of ["no-preference", "reduce"] as const) {
  for (const locale of ["es", "en"]) {
    for (const how of ["keyboard", "pointer"] as const) {
      test(`Back returns focus to the journey photograph (${locale}, ${how}, motion ${reducedMotion})`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion });
        await page.goto(`/${locale}`);
        const before = await leaveAndGoBack(page, journeyLink(page), how);

        await expect(journeyLink(page)).toBeFocused();
        expect(Math.abs((await settle(page)) - before)).toBeLessThanOrEqual(1);
        // Visible focus for the keyboard, no ring after a click.
        expect(await journeyLink(page).evaluate((link) => link.matches(":focus-visible"))).toBe(how === "keyboard");

        // Tab goes on from the photograph, not from the top of the page.
        await page.keyboard.press("Tab");
        await expect(page.locator("#main-content")).not.toBeFocused();
        expect(await settle(page)).toBeGreaterThanOrEqual(before - 1);
      });
    }
  }

  test(`Back returns focus to the photograph of the hero (motion ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/es");
    await leaveAndGoBack(page, heroLink(page), "keyboard");

    await expect(heroLink(page)).toBeFocused();
    expect(await scrollY(page)).toBe(0);
  });

  test(`the departure is spent once (motion ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/es");
    await leaveAndGoBack(page, journeyLink(page), "keyboard");
    await expect(journeyLink(page)).toBeFocused();

    // Away and back again without using a photograph: nothing to restore.
    await page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link", { name: "Series" }).click();
    await expect(page).toHaveURL(/\/es\/series$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/es$/);
    await settle(page);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  });
}

test("a direct visit takes no focus, even with a stored return", async ({ page }) => {
  await page.goto("/es");
  await leaveAndGoBack(page, journeyLink(page), "keyboard");
  await expect(journeyLink(page)).toBeFocused();

  await page.goto("/es");
  await settle(page);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test("a page revived from the back/forward cache restores without taking over a focus", async ({ page }) => {
  await page.goto("/es");
  const link = journeyLink(page);
  await link.scrollIntoViewIfNeeded();
  await settle(page);
  // Automated browsers do not keep the cache: stand in for what it brings back.
  const revive = () => page.evaluate(() => {
    const href = document.querySelector('#selected-work a[href*="/photo/"]')!.getAttribute("href");
    window.history.replaceState({ ...window.history.state, rawVivesDeparture: { href, index: 0, keyboard: true } }, "");
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });

  const contact = page.locator('header a[href="/es#contact"]');
  await contact.focus();
  await revive();
  await expect(contact).toBeFocused();

  await contact.blur();
  await revive();
  await expect(link).toBeFocused();
});
