import { test } from "@playwright/test";

test("records an empty-page animation timing control", async ({ page }, testInfo) => {
  await page.goto("about:blank");
  await page.bringToFront();
  const control = await page.evaluate(() => new Promise<{ p95: number; max: number }>(resolve => {
    const gaps: number[] = [];
    let previous = 0;
    function tick(now: number) {
      if (previous) gaps.push(now - previous);
      previous = now;
      if (gaps.length < 40) requestAnimationFrame(tick);
      else { gaps.sort((a,b) => a-b); resolve({ p95: gaps[Math.floor(gaps.length * .95)], max: Math.max(...gaps) }); }
    }
    requestAnimationFrame(tick);
  }));
  await testInfo.attach("timing-control", { body: JSON.stringify(control), contentType: "application/json" });
});

test("records frame and atlas decode cost", async ({ page }, testInfo) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const costs = await page.evaluate(async () => {
    const result: { url: string; milliseconds: number[] }[] = [];
    for (const url of ["/hero/frames-v1/000.webp", "/hero/atlases-v2/000.webp"]) {
      const blob = await (await fetch(url)).blob();
      const milliseconds: number[] = [];
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        const bitmap = await createImageBitmap(blob);
        milliseconds.push(performance.now() - start);
        bitmap.close();
      }
      result.push({ url, milliseconds });
    }
    return result;
  });
  await testInfo.attach("decode-cost", { body: JSON.stringify(costs), contentType: "application/json" });
});
