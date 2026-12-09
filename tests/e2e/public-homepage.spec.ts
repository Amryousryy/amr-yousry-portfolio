import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`public homepage hydrates and routes mission actions at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const hydrationErrors: string[] = [];
    const recordHydrationError = (message: string) => {
      if (/hydration|hydrated|Minified React error #418/i.test(message)) hydrationErrors.push(message);
    };
    page.on("pageerror", (error) => recordHydrationError(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") recordHydrationError(message.text());
    });

    // Re-enter from another route to exercise both cold loads and cached server markup.
    for (let visit = 0; visit < 3; visit += 1) {
      await page.goto("/", { waitUntil: "networkidle" });
      const select = page.getByRole("link", { name: "SELECT MISSION", exact: true });
      const start = page.getByRole("link", { name: "START MISSION", exact: true });
      await expect(select).toHaveAttribute("href", "/#projects");
      await expect(start).toHaveAttribute("href", "/#contact");
      await select.click();
      await expect(page).toHaveURL(/\/#projects$/);
      await start.click();
      await expect(page).toHaveURL(/\/#contact$/);
      await expect(page.locator("#contact form")).toHaveCount(0);
      await page.goto("/projects");
      await expect(page.locator("main h1")).toBeVisible();
    }
    expect(hydrationErrors).toEqual([]);
  });
}
