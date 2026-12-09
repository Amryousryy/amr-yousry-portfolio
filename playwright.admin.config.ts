import { defineConfig } from "@playwright/test";

// This suite writes drafts. Run only against an explicitly isolated local DB.
if (process.env.ADMIN_QA_ISOLATED_DB !== "1")
  throw new Error(
    "Set ADMIN_QA_ISOLATED_DB=1 only when using an isolated test database.",
  );
const baseURL = process.env.BASE_URL || "http://127.0.0.1:3002";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
  throw new Error("Admin mutation tests must run locally.");

export default defineConfig({
  testDir: "tests/admin",
  globalSetup: "tests/e2e/global-setup.ts",
  timeout: 90000,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: ".qa/admin-test-results.json" }]],
  outputDir: ".qa/admin-test-artifacts",
  use: {
    baseURL,
    storageState: "tests/e2e/auth-state.json",
    screenshot: "only-on-failure",
  },
  projects: ["chromium", "firefox", "webkit"].flatMap((browserName) => [
    {
      name: `${browserName}-desktop`,
      use: {
        browserName: browserName as "chromium" | "firefox" | "webkit",
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: `${browserName}-mobile`,
      use: {
        browserName: browserName as "chromium" | "firefox" | "webkit",
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      },
    },
  ]),
});
