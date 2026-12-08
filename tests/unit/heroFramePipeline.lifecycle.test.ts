/**
 * Phase 2L — lifecycle reliability coverage for the hero frame pipeline.
 *
 * These tests exercise the resource-ownership invariants that matter when the
 * owning React component mounts, unmounts, remounts and tears down while
 * network/decoding work is still in flight. They run in the default (node)
 * Vitest environment using injected fetch/decode doubles; they are pipeline
 * tests, not React component lifecycle tests (see the Phase 2L browser probe for
 * the component-level lifecycle evidence).
 */
import { describe, expect, it, vi } from "vitest";

import {
  FramePipeline,
  type FramePipelineOptions,
  type FrameResponse,
} from "@/components/sections/hero/framePipeline";
import { fixedFrameForMotion } from "@/components/sections/hero/HeroFrameSequence";

type FakeBitmap = ImageBitmap & { close: ReturnType<typeof vi.fn> };

const okResponse = (): FrameResponse => ({
  ok: true,
  status: 200,
  blob: async () => ({}) as Blob,
});

const indexFromUrl = (url: string) =>
  Number(url.slice(url.lastIndexOf("/") + 1).replace(".png", ""));

/** Let every pending microtask and several macrotask turns settle. */
const flush = async (turns = 12) => {
  for (let i = 0; i < turns; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

function makePipeline(options: {
  frameCount?: number;
  bytesPerFrame?: number;
  budgetBytes?: () => number;
  prefetchRadius?: number;
  maxParallel?: number;
  fetchImpl?: FramePipelineOptions["fetchImpl"];
  decodeImpl?: FramePipelineOptions["decodeImpl"];
  onDecoded?: FramePipelineOptions["onDecoded"];
}) {
  const bitmaps: FakeBitmap[] = [];
  const decodeImpl =
    options.decodeImpl ??
    (async () => {
      const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
      bitmaps.push(bitmap);
      return bitmap;
    });

  const pipeline = new FramePipeline({
    frameCount: options.frameCount ?? 187,
    bytesPerFrame: options.bytesPerFrame ?? 100,
    budgetBytes: options.budgetBytes ?? (() => 100 * 22),
    prefetchRadius: options.prefetchRadius ?? 10,
    maxParallel: options.maxParallel ?? 6,
    urlFor: (index) => `/hero/f/${index}.png`,
    fetchImpl: options.fetchImpl ?? (async () => okResponse()),
    decodeImpl,
    onDecoded: options.onDecoded,
  });

  return { pipeline, bitmaps };
}

describe("FramePipeline lifecycle", () => {
  it("unmount while a fetch is pending aborts it, marks nothing failed and decodes nothing", async () => {
    const aborted: number[] = [];
    let decoded = 0;
    const { pipeline } = makePipeline({
      fetchImpl: (url, init) =>
        new Promise<FrameResponse>((_resolve, reject) => {
          const index = indexFromUrl(url);
          const signal = init.signal;
          const onAbort = () => {
            aborted.push(index);
            reject(new DOMException("Aborted", "AbortError"));
          };
          if (signal?.aborted) return onAbort();
          signal?.addEventListener("abort", onAbort);
        }),
      decodeImpl: async () => {
        decoded += 1;
        return { close: vi.fn() } as unknown as FakeBitmap;
      },
    });

    pipeline.setTarget(40, 1);
    await flush(2);
    expect(pipeline.pending).toBeGreaterThan(0);

    pipeline.dispose();
    await flush();

    expect(aborted.length).toBeGreaterThan(0);
    expect(decoded).toBe(0);
    expect(pipeline.failedFrames()).toEqual([]);
    expect(pipeline.pending).toBe(0);
    expect(pipeline.size).toBe(0);
    expect(pipeline.bytes).toBe(0);
  });

  it("unmount while createImageBitmap is pending closes the late bitmap exactly once", async () => {
    let release: (() => void) | null = null;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const bitmaps: FakeBitmap[] = [];
    const { pipeline } = makePipeline({
      fetchImpl: async () => okResponse(),
      decodeImpl: async () => {
        await gate;
        const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
        bitmaps.push(bitmap);
        return bitmap;
      },
    });

    pipeline.setTarget(0, 0);
    await flush(4);
    expect(pipeline.pending).toBeGreaterThan(0);

    pipeline.dispose();
    release!();
    await flush();

    expect(bitmaps.length).toBeGreaterThan(0);
    for (const bitmap of bitmaps) expect(bitmap.close).toHaveBeenCalledTimes(1);
    expect(pipeline.size).toBe(0);
    expect(pipeline.bytes).toBe(0);
  });

  it("setTarget/setFixedFrame after dispose are inert (no fetches, no decodes)", async () => {
    let fetches = 0;
    let decodes = 0;
    const { pipeline } = makePipeline({
      fetchImpl: async () => {
        fetches += 1;
        return okResponse();
      },
      decodeImpl: async () => {
        decodes += 1;
        return { close: vi.fn() } as unknown as FakeBitmap;
      },
    });

    pipeline.setTarget(10, 1);
    await flush();
    pipeline.dispose();
    const fetchesAfterDispose = fetches;
    const decodesAfterDispose = decodes;

    pipeline.setTarget(100, 1);
    pipeline.setFixedFrame(0);
    pipeline.setTarget(5, -1);
    await flush();

    expect(fetches).toBe(fetchesAfterDispose);
    expect(decodes).toBe(decodesAfterDispose);
    expect(pipeline.size).toBe(0);
  });

  it("remount (new pipeline) after unmount starts from valid state and loads frame 0", async () => {
    const first = makePipeline({});
    first.pipeline.setTarget(30, 1);
    await flush();
    first.pipeline.dispose();
    for (const bitmap of first.bitmaps) expect(bitmap.close).toHaveBeenCalledTimes(1);

    // A fresh pipeline stands in for the remount.
    const requested: number[] = [];
    const second = makePipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });
    second.pipeline.setTarget(0, 0);
    await flush();
    await flush();

    expect(requested).toContain(0);
    expect(second.pipeline.has(0)).toBe(true);
    expect(second.pipeline.size).toBeGreaterThan(0);
    second.pipeline.dispose();
  });

  it("repeated mount/unmount cycles close every produced bitmap exactly once and leak nothing", async () => {
    const produced: FakeBitmap[] = [];
    for (let cycle = 0; cycle < 6; cycle++) {
      const { pipeline, bitmaps } = makePipeline({});
      pipeline.setTarget(cycle * 5, 1);
      await flush();
      await flush();
      pipeline.dispose();
      produced.push(...bitmaps);
    }

    expect(produced.length).toBeGreaterThan(0);
    for (const bitmap of produced) {
      expect(bitmap.close).toHaveBeenCalledTimes(1);
    }
  });

  it("keeps accounting consistent when the byte budget shrinks mid-flight (resize/DPR change)", async () => {
    let budget = 100 * 22;
    const { pipeline } = makePipeline({
      bytesPerFrame: 100,
      budgetBytes: () => budget,
    });

    pipeline.setTarget(20, 1);
    await flush();
    await flush();
    expect(pipeline.size).toBeGreaterThan(3);
    const before = pipeline.size;

    // A narrower viewport class (mobile budget) arrives while frames are loaded.
    budget = 100 * 3;
    pipeline.setTarget(20, 0);
    await flush();

    expect(pipeline.size).toBeLessThanOrEqual(3);
    expect(pipeline.size).toBeLessThan(before);
    expect(pipeline.bytes).toBeLessThanOrEqual(100 * 3);
    expect(pipeline.bytes).toBe(pipeline.size * 100);
    pipeline.dispose();
  });

  it("stays pinned across a lifecycle when reduced motion is enabled before mount", async () => {
    const requested: number[] = [];
    const { pipeline } = makePipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    // Enabled before mount == pinned before the first scroll target is applied.
    pipeline.setFixedFrame(fixedFrameForMotion(true));
    await flush();
    pipeline.setTarget(90, 1);
    pipeline.setTarget(30, -1);
    await flush();

    expect([...new Set(requested)]).toEqual([0]);
    expect(pipeline.windowRadius).toBe(0);

    // Unmount tears it down cleanly.
    pipeline.dispose();
    expect(pipeline.size).toBe(0);
    expect(pipeline.bytes).toBe(0);
  });

  it("re-pins and re-resumes correctly across a dispose-free toggle sequence", async () => {
    const requested: number[] = [];
    const { pipeline } = makePipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    // Mounted under normal motion, user scrolls.
    pipeline.setTarget(60, 1);
    await flush();
    expect([...new Set(requested)].some((i) => i !== 0)).toBe(true);

    // Preference enabled after mount: window collapses.
    pipeline.setFixedFrame(fixedFrameForMotion(true));
    await flush();
    const afterPin = requested.length;
    pipeline.setTarget(10, -1);
    await flush();
    expect(requested.slice(afterPin).every((i) => i === 0)).toBe(true);

    // Preference disabled after being enabled: window resumes.
    pipeline.setFixedFrame(fixedFrameForMotion(false));
    await flush();
    await flush();
    expect([...new Set(requested)].some((i) => i !== 0)).toBe(true);

    pipeline.dispose();
  });

  it("ignores a late decode that completes after a remount, without touching the new pipeline's cache", async () => {
    let release: (() => void) | null = null;
    const oldBitmaps: FakeBitmap[] = [];
    const old = makePipeline({
      fetchImpl: async () => okResponse(),
      decodeImpl: () =>
        new Promise<ImageBitmap>((resolve) => {
          release = () => {
            const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
            oldBitmaps.push(bitmap);
            resolve(bitmap);
          };
        }),
    });

    old.pipeline.setTarget(0, 0);
    await flush(4);
    old.pipeline.dispose();

    // Remount: a brand new pipeline is live while the old decode is still pending.
    const fresh = makePipeline({});
    fresh.pipeline.setTarget(0, 0);
    await flush();

    release!();
    await flush();

    // The stale bitmaps belong to the old pipeline and are each released once.
    expect(oldBitmaps.length).toBeGreaterThan(0);
    for (const bitmap of oldBitmaps) expect(bitmap.close).toHaveBeenCalledTimes(1);
    expect(old.pipeline.size).toBe(0);
    // The new pipeline is unaffected and holds its own frame.
    expect(fresh.pipeline.has(0)).toBe(true);
    fresh.pipeline.dispose();
  });
});
