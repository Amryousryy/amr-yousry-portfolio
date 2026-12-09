import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/cross-browser",
  timeout: 90000,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: ".qa/cross-browser-results.json" }]],
  outputDir: ".qa/cross-browser-artifacts",
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:3003",
    headless: true,
    storageState: { cookies: [], origins: [] },
    screenshot: "only-on-failure",
  },
  projects: ["chromium", "firefox", "webkit"].flatMap((browserName) => [
    { name: `${browserName}-desktop`, use: { browserName: browserName as "chromium" | "firefox" | "webkit", viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } },
    { name: `${browserName}-mobile`, use: { browserName: browserName as "chromium" | "firefox" | "webkit", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, ...(browserName === "webkit" ? { isMobile: true } : {}) } },
  ]),
});
