import { expect, test } from "@playwright/test";

test("profile, navigation, project detail and contact remain usable", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/", { waitUntil: "networkidle" });
  if (testInfo.project.name.endsWith("mobile")) {
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page.locator("header").getByRole("link", { name: "ABOUT", exact: true }).click();
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute("aria-expanded", "false");
  }
  await page.getByRole("button", { name: "Skills & tools", exact: true }).click();
  await expect(page.locator(".player-inventory li").first()).toBeVisible();
  await page.getByRole("button", { name: "Choose appearance 3", exact: true }).click();
  await expect(page.getByRole("button", { name: "Choose appearance 3", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "View All Projects", exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.locator(".archive-heading h1")).toHaveText("Work");
  const project = page.locator(".archive-grid .mission-card-link").first();
  const href = await project.getAttribute("href");
  expect(href).toMatch(/^\/projects\/.+/);
  await project.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator("main h1")).toBeVisible();
  await page.goto("/contact", { waitUntil: "networkidle" });
  await expect(page.locator("main h1")).toHaveText(/Start\s*Mission/i);
  await expect(page.locator("main form")).toHaveCount(0);
  expect(await page.locator("#project-inquiry a").count()).toBe(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  expect(errors).toEqual([]);
});
