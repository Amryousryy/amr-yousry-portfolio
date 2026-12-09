import { test, expect } from "@playwright/test";

const source =
  "https://www.behance.net/gallery/236278681/Cars-Social-Media-Project";
const image =
  "https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/c23844236278681.68e820e7564fb.png";
const savedPage = `<html><head><meta property="og:url" content="${source}"><meta property="og:title" content="Cars Social Media Project"><meta property="og:image" content="${image}"></head><body><div id="project-modules"><div class="js-project-module image"><img src="${image}"></div><div class="js-project-module text"><p>Imported project narrative.</p></div><div class="js-project-module embed"><iframe src="https://player.vimeo.com/video/123456"></iframe></div></div></body></html>`;

test("responsive workspace, accessible navigation and no page overflow", async ({
  page,
}, testInfo) => {
  await page.goto("/admin/projects");
  await expect(
    page.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Import from Behance", exact: true }),
  ).toBeVisible();
  // Compare all counters with independent paginated list totals, including
  // inventories larger than the first page (CI seeds 27 projects).
  for (const [index, filter] of [
    "",
    "&status=published",
    "&status=draft",
    "&featured=true",
  ].entries()) {
    const response = await page.request.get(
      `/api/projects?admin=true&limit=1${filter}`,
    );
    expect(response.ok()).toBe(true);
    const result = await response.json();
    await expect(
      page
        .locator(".admin-insights > button")
        .nth(index)
        .locator(":scope > span"),
    ).toHaveText(String(result.meta.total));
  }
  await expect(
    page.getByLabel("Projects per page", { exact: true }),
  ).toHaveValue("12");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  if (testInfo.project.name.includes("mobile")) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(
      page.getByRole("dialog", { name: "Navigation", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Navigation", exact: true }),
    ).not.toBeVisible();
  }
  await page.screenshot({
    path: testInfo.outputPath("workspace.png"),
    fullPage: true,
  });
  const importButton = page.getByRole("button", {
    name: "Import from Behance",
    exact: true,
  });
  await importButton.click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Import from Behance", exact: true }),
  ).not.toBeVisible();
  await expect(importButton).toBeFocused();
});

test("content, homepage and analytics screens remain usable at this viewport", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  for (const path of [
    "/admin/homepage",
    "/admin/content/hero",
    "/admin/content",
    "/admin/content/contact",
    "/admin/analytics",
  ]) {
    await page.goto(path);
    await expect(page.locator(".admin-main")).toBeVisible();
    await expect(page.locator(".admin-main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Page overflow: ${path}`,
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("saved Behance page → draft → edit/reorder → saved preview, without publishing", async ({
  page,
  request,
}, testInfo) => {
  let id = "";
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  try {
    const baseline = await (
      await request.get("/api/projects?admin=true&limit=1")
    ).json();
    await page.goto("/admin/projects");
    await page
      .getByRole("button", { name: "Import from Behance", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Import from Behance",
      exact: true,
    });
    await dialog.getByLabel("Project URL", { exact: true }).fill(source);
    await dialog.getByText("Import saved page", { exact: true }).click();
    await dialog.getByLabel("Saved project page").setInputFiles({
      name: "project.html",
      mimeType: "text/html",
      buffer: Buffer.from(savedPage),
    });
    await expect(
      dialog.getByText("3 modules found", { exact: true }),
    ).toBeVisible();
    await expect(dialog.getByText("1 images", { exact: true })).toBeVisible();
    await expect(dialog.getByText("1 videos", { exact: true })).toBeVisible();
    const slug = `qa-behance-${testInfo.project.name}-${Date.now()}`;
    await dialog
      .getByLabel("Project title", { exact: true })
      .fill("Imported campaign QA");
    await dialog.getByLabel("URL slug", { exact: true }).fill(slug);
    await page.screenshot({
      path: testInfo.outputPath("import-preview.png"),
      fullPage: true,
    });
    await dialog
      .getByRole("button", { name: "Import as draft", exact: true })
      .click();
    await page.waitForURL(/\/admin\/projects\/edit\/[a-f0-9]{24}/);
    id = page.url().split("/").pop()!;
    await expect(
      page.getByPlaceholder("Project title", { exact: true }),
    ).toHaveValue("Imported campaign QA");
    await page.goBack();
    await expect(page).toHaveURL(/\/admin\/projects$/);
    await expect(
      page.locator(".admin-insights > button").first().locator(":scope > span"),
    ).toHaveText(String(baseline.meta.total + 1));
    await page.goForward();
    await expect(
      page.getByPlaceholder("Project title", { exact: true }),
    ).toHaveValue("Imported campaign QA");
    await page
      .getByRole("button", { name: "Project content", exact: true })
      .click();
    await expect(
      page.getByRole("textbox", { name: "Section 1 media 1 URL", exact: true }),
    ).toHaveValue(image);
    await page
      .getByRole("button", { name: "Move section 2 up", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "Section 1 content", exact: true })
      .fill("Edited imported narrative.");
    const saved = page.waitForResponse(
      (r) =>
        r.url().includes(`/api/projects/${id}`) &&
        r.request().method() === "PUT",
    );
    await page.getByRole("button", { name: "Save Draft", exact: true }).click();
    expect((await saved).ok()).toBe(true);
    const stored = await request.get(`/api/projects/${id}?admin=true`);
    const { data } = await stored.json();
    expect(data.status).toBe("draft");
    expect(data.year).toBe("");
    expect(data.sections).toHaveLength(3);
    expect(data.sections[0].content).toBe("Edited imported narrative.");
    expect(data.sections[1].media[0].url).toBe(image);
    await page.reload();
    await page
      .getByRole("button", { name: "Project content", exact: true })
      .click();
    await expect(
      page.getByRole("textbox", { name: "Section 1 content", exact: true }),
    ).toHaveValue("Edited imported narrative.");
    if (testInfo.project.name.includes("mobile")) {
      await page.setViewportSize({ width: 320, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.screenshot({
      path: testInfo.outputPath("editor.png"),
      fullPage: true,
    });
    await page.goto(`/preview/project/${id}`);
    await expect(page.getByTestId("project-story-sections")).toBeVisible();
    await expect(
      page.getByText("Edited imported narrative.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByTestId("project-story-sections").locator("img"),
    ).toHaveCount(1);
    await expect(
      page.getByTestId("project-story-sections").locator("iframe"),
    ).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const anonymous = await page.context().browser()!.newContext();
    const hidden = await anonymous.request.get(`/api/projects/${id}`);
    expect(hidden.status()).toBe(404);
    await anonymous.close();
    expect(errors).toEqual([]);
  } finally {
    if (id) {
      const item = await (
        await request.get(`/api/projects/${id}?admin=true`)
      ).json();
      if (
        item.data?.slug?.startsWith("qa-behance-") &&
        item.data.status === "draft"
      )
        await request.delete(`/api/projects/${id}`);
    }
  }
});
