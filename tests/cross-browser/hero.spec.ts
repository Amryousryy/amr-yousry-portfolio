import { expect, test } from "@playwright/test";

test("hero renders original-resolution poses and routes mission actions", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  // Model latency on a cold cache without throttling the whole test runner.
  await page.route(/\/hero\/(frames-v1|atlases-v2)\//, async route => {
    await new Promise(resolve => setTimeout(resolve, 80));
    await route.continue();
  });
  await page.addInitScript(() => {
    const state = { samples: [] as number[], tileWidths: [] as number[], paintKeys: [] as string[], drawing: false };
    const sources = new WeakMap<object, number>();
    let sourceSequence = 0;
    (window as unknown as { heroQA: typeof state }).heroQA = state;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      if ((this.canvas as HTMLCanvasElement).classList.contains("hero-frames-canvas")) {
        state.tileWidths.push(args.length === 9 ? Number(args[3]) : Number((args[0] as ImageBitmap).width));
        const source = args[0] as object;
        if (!sources.has(source)) sources.set(source, sourceSequence++);
        state.paintKeys.push(`${sources.get(source)}:${args.length === 9 ? `${args[1]}:${args[2]}` : "full"}`);
      }
      return Reflect.apply(draw, this, args);
    } as typeof draw;
    let last = 0;
    function tick(now: number) {
      if (state.drawing && last) state.samples.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.bringToFront();
  await expect(page.locator(".hero-frames")).toHaveClass(/hero-frames--painted/);
  const geometry = await page.evaluate(() => {
    const track = document.querySelector(".hero-scroll-track") as HTMLElement;
    const stage = document.querySelector(".hero-scroll-stage") as HTMLElement;
    return { top: track.getBoundingClientRect().top + scrollY, travel: track.offsetHeight - stage.offsetHeight, width: innerWidth };
  });
  expect(geometry.width).toBe(testInfo.project.name.endsWith("mobile") ? 390 : 1440);
  await page.evaluate(() => { (window as unknown as { heroQA: { drawing: boolean } }).heroQA.drawing = true; });
  for (const progress of [0, .12, .28, .47, .7, .95, .6, .25, 0]) {
    await page.evaluate(({ top, travel, progress }) => scrollTo({ top: Math.max(0, top + travel * progress), behavior: "instant" }), { ...geometry, progress });
    await page.waitForTimeout(90);
  }
  await page.waitForTimeout(250);
  const evidence = await page.evaluate(() => {
    const state = (window as unknown as { heroQA: { drawing: boolean; tileWidths: number[]; samples: number[]; paintKeys: string[] } }).heroQA;
    state.drawing = false;
    const canvas = document.querySelector(".hero-frames-canvas") as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const samples = state.samples.slice().sort((a,b) => a-b);
    return { draws: state.tileWidths.length, distinctPaints: new Set(state.paintKeys).size, sourceWidths: [...new Set(state.tileWidths)], canvas: { width: canvas.width, height: canvas.height, cssWidth: rect.width, cssHeight: rect.height }, rafP95: samples[Math.floor(samples.length * .95)], rafMax: Math.max(...samples), overflow: document.documentElement.scrollWidth > innerWidth };
  });
  await testInfo.attach("hero-evidence", { body: JSON.stringify({ ...evidence, decoderWorkerCount: page.workers().length }, null, 2), contentType: "application/json" });
  expect(evidence.overflow).toBe(false);
  expect(evidence.sourceWidths.every(width => width === 480)).toBe(true);
  expect(page.workers().length).toBeGreaterThan(0);
  // Performance above is reported separately from functionality. In particular,
  // Windows WebKit uses software compositing: a fixed 90ms sleep cannot serve as
  // a portable assertion that a new pose has painted. Wait for real paints here.
  for (const progress of [.25, .75, 0]) {
    const before = await page.evaluate(() => (window as unknown as { heroQA: { paintKeys: string[] } }).heroQA.paintKeys.length);
    await page.evaluate(({ top, travel, progress }) => scrollTo({ top: Math.max(0, top + travel * progress), behavior: "instant" }), { ...geometry, progress });
    await expect.poll(() => page.evaluate(() => (window as unknown as { heroQA: { paintKeys: string[] } }).heroQA.paintKeys.length), { timeout: 10000 }).toBeGreaterThan(before);
  }
  expect(await page.evaluate(() => new Set((window as unknown as { heroQA: { paintKeys: string[] } }).heroQA.paintKeys).size)).toBeGreaterThan(2);
  await page.getByRole("link", { name: "SELECT MISSION", exact: true }).click();
  await expect(page).toHaveURL(/\/#projects$/);
  await page.getByRole("link", { name: "START MISSION", exact: true }).click();
  await expect(page).toHaveURL(/\/#contact$/);
  await expect(page.locator("#contact form")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("reduced motion keeps a static character without requesting animation atlases", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const atlases: string[] = [];
  page.on("request", request => { if (/\/hero\/(atlases-v2\/|frames-v1\/preview)/.test(request.url())) atlases.push(request.url()); });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".hero-frames")).toHaveClass(/hero-frames--painted/);
  await page.evaluate(() => scrollTo({ top: 500, behavior: "instant" }));
  await page.waitForTimeout(150);
  expect(atlases).toEqual([]);
});
