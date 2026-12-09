import { expect, test } from "@playwright/test";

test("contact icons load, retain brand color and fit responsive cards", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/contact", { waitUntil: "networkidle" });
  const sprite = await page.request.get("/icons/contact/pixel-social-v2.svg");
  expect(sprite.status()).toBe(200);
  const credits = await page.request.get("/icons/contact/credits.txt");
  expect(credits.status()).toBe(200);
  const notices = await credits.text();
  expect(notices).toContain("MIT License");
  expect(notices).toContain("CC0 1.0");
  expect(notices).not.toContain("HackerNoon");
  const glyphs = page.locator("#project-inquiry svg use");
  await expect(glyphs).toHaveCount(6);
  // A loaded outer SVG can still contain a blank external symbol in a browser.
  // Check the painted glyph geometry after its shared resource resolves.
  await expect.poll(() => glyphs.evaluateAll(elements => elements.every(element => (element as SVGGraphicsElement).getBBox().width > 0))).toBe(true);
  const initialLinks = await page.locator("#project-inquiry a").evaluateAll(elements => elements.map(element => element.getAttribute("href")));
  for (const width of testInfo.project.name.endsWith("mobile") ? [320, 390] : [768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.locator("#project-inquiry svg").evaluateAll(elements => elements.map(element => {
      const icon = element.getBoundingClientRect();
      const card = element.closest("a")!.getBoundingClientRect();
      return { width: icon.width, color: getComputedStyle(element).color, fits: icon.left >= card.left && icon.right <= card.right && icon.top >= card.top && icon.bottom <= card.bottom };
    }));
    expect(layout.every(icon => icon.fits)).toBe(true);
    expect(layout.slice(0, 2).every(icon => icon.width === 48)).toBe(true);
    expect(layout.slice(2).every(icon => icon.width === (width < 768 ? 48 : 60))).toBe(true);
    const socialLinks = await page.locator(".mission-social-link").evaluateAll(elements => elements.map(element => {
      const link = element.getBoundingClientRect();
      const label = element.querySelector("span:last-child")!.getBoundingClientRect();
      return { top: link.top, width: link.width, height: link.height, labelFits: label.left >= link.left && label.right <= link.right };
    }));
    expect(socialLinks.every(link => link.width >= 44 && link.height >= 44 && link.labelFits)).toBe(true);
    expect(Math.max(...socialLinks.map(link => link.top)) - Math.min(...socialLinks.map(link => link.top))).toBeLessThan(1);
    expect(new Set(layout.map(icon => icon.color))).toEqual(new Set(["rgb(34, 211, 238)"]));
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    const surfaces = await page.locator(".mission-channel-icon, .mission-social-link").evaluateAll(elements => elements.map(element => {
      const style = getComputedStyle(element);
      return { border: style.borderTopWidth, background: style.backgroundColor };
    }));
    expect(surfaces.every(surface => surface.border === "0px" && surface.background === "rgba(0, 0, 0, 0)")).toBe(true);
    await testInfo.attach(`contact-${width}px`, { body: await page.screenshot({ fullPage: true, scale: "css" }), contentType: "image/png" });
  }
  expect(await page.locator("#project-inquiry a").evaluateAll(elements => elements.map(element => element.getAttribute("href")))).toEqual(initialLinks);
  await expect(page.getByRole("link", { name: "Icon credits and licenses" })).toHaveCount(0);
  await expect(page.locator("footer")).not.toContainText("HackerNoon");
  expect(errors).toEqual([]);
});
