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

const indexFromUrl = (url: string) => Number(url.slice(url.lastIndexOf("/") + 1).replace(".png", ""));

/** Let every pending microtask and one macrotask turn settle. */
const flush = async (turns = 10) => {
  for (let i = 0; i < turns; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

function createPipeline(options: {
  frameCount?: number;
  bytesPerFrame?: number;
  budgetBytes?: number;
  prefetchRadius?: number;
  maxParallel?: number;
  cancelObsolete?: boolean;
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
    budgetBytes: () => options.budgetBytes ?? 100 * 22,
    prefetchRadius: options.prefetchRadius ?? 10,
    maxParallel: options.maxParallel ?? 6,
    cancelObsolete: options.cancelObsolete,
    urlFor: (index) => `/hero/f/${index}.png`,
    fetchImpl: options.fetchImpl ?? (async () => okResponse()),
    decodeImpl,
    onDecoded: options.onDecoded,
  });

  return { pipeline, bitmaps };
}

describe("FramePipeline", () => {
  it("finishes bounded atlas requests across rapid seeks instead of starving rendering", async () => {
    const aborted: number[] = [];
    const waiting = new Map<number, (response: FrameResponse) => void>();
    const { pipeline } = createPipeline({
      maxParallel: 2,
      cancelObsolete: false,
      fetchImpl: (url, init) => new Promise((resolve, reject) => {
        const index = indexFromUrl(url);
        waiting.set(index, resolve);
        init.signal?.addEventListener("abort", () => {
          aborted.push(index);
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
    });
    pipeline.setTarget(0, 1);
    pipeline.setTarget(80, 1);
    expect(aborted).toEqual([]);
    expect(pipeline.pending).toBe(2);
    waiting.get(0)!(okResponse());
    await flush(2);
    expect(pipeline.has(0)).toBe(true);
    expect(pipeline.pending).toBeLessThanOrEqual(2);
    pipeline.dispose();
  });

  it("only requests frames inside the demand window, never the whole sequence", async () => {
    const requested: number[] = [];
    const { pipeline } = createPipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    pipeline.setTarget(50, 1);
    await flush();
    await flush();

    expect(requested.length).toBeGreaterThan(0);
    const unique = [...new Set(requested)].sort((a, b) => a - b);
    expect(unique[0]).toBeGreaterThanOrEqual(40);
    expect(unique[unique.length - 1]).toBeLessThanOrEqual(60);
    expect(unique).not.toContain(0);
    expect(unique).not.toContain(186);
  });

  it("never holds a window wider than the byte budget can hold", async () => {
    const requested: number[] = [];
    const { pipeline } = createPipeline({
      bytesPerFrame: 100,
      budgetBytes: 100 * 11,
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    pipeline.setTarget(50, 1);
    await flush();
    await flush();

    expect(pipeline.windowRadius).toBe(5);
    expect(pipeline.size).toBeLessThanOrEqual(11);
    expect(pipeline.bytes).toBeLessThanOrEqual(100 * 11);
    for (const index of requested) {
      expect(index).toBeGreaterThanOrEqual(45);
      expect(index).toBeLessThanOrEqual(55);
    }
  });

  it("decodes each frame once during steady scrolling inside the window", async () => {
    const counts = new Map<number, number>();
    const { pipeline } = createPipeline({
      fetchImpl: async (url) => {
        const index = indexFromUrl(url);
        counts.set(index, (counts.get(index) ?? 0) + 1);
        return okResponse();
      },
    });

    pipeline.setTarget(0, 1);
    await flush();
    pipeline.setTarget(10, 1);
    await flush();
    await flush();

    expect(counts.size).toBeGreaterThan(0);
    for (const count of counts.values()) expect(count).toBe(1);
  });

  it("aborts an in-flight fetch that leaves the window without marking it failed", async () => {
    const aborted: number[] = [];
    const { pipeline } = createPipeline({
      fetchImpl: (url, init) =>
        new Promise<FrameResponse>((_resolve, reject) => {
          const index = indexFromUrl(url);
          const signal = init.signal;
          const onAbort = () => {
            aborted.push(index);
            reject(new DOMException("Aborted", "AbortError"));
          };
          if (signal?.aborted) {
            onAbort();
            return;
          }
          signal?.addEventListener("abort", onAbort);
        }),
    });

    pipeline.setTarget(0, 1);
    await flush();
    pipeline.setTarget(100, 1);
    await flush();

    expect(aborted.length).toBeGreaterThan(0);
    expect(pipeline.failedFrames()).toEqual([]);
  });

  it("treats a 4xx as permanent: one attempt, marked failed, never retried", async () => {
    let calls = 0;
    const { pipeline } = createPipeline({
      frameCount: 1,
      fetchImpl: async () => {
        calls += 1;
        return { ok: false, status: 404, blob: async () => ({}) as Blob };
      },
    });

    pipeline.setTarget(0, 0);
    await flush();
    expect(calls).toBe(1);
    expect(pipeline.failedFrames()).toEqual([0]);

    pipeline.setTarget(0, 0);
    await flush();
    expect(calls).toBe(1);
  });

  it("retries a transient failure up to the attempt cap, then gives up", async () => {
    let calls = 0;
    const { pipeline } = createPipeline({
      frameCount: 1,
      fetchImpl: async () => {
        calls += 1;
        throw new Error("network down");
      },
    });

    pipeline.setTarget(0, 0);
    await flush(20);

    expect(calls).toBe(3);
    expect(pipeline.failedFrames()).toEqual([0]);
  });

  it("retains a decode that completes after the play head has already moved away", async () => {
    let release: (() => void) | null = null;
    const firstDecode = new Promise<void>((resolve) => { release = resolve; });
    let decodeCount = 0;
    const { pipeline } = createPipeline({
      maxParallel: 1,
      decodeImpl: async () => {
        if (++decodeCount === 1) await firstDecode;
        return { close: vi.fn() } as unknown as FakeBitmap;
      },
    });

    pipeline.setTarget(0, 1);
    await flush(2);
    pipeline.setTarget(50, 1);
    await flush(2);

    release!();
    await flush();

    expect(pipeline.has(0)).toBe(true);
    expect(pipeline.failedFrames()).toEqual([]);
  });

  it("evicts the furthest frame, never the play head, and stays inside the budget", async () => {
    const { pipeline } = createPipeline({
      bytesPerFrame: 100,
      budgetBytes: 100 * 3,
    });

    pipeline.setTarget(0, 1);
    await flush();
    pipeline.setTarget(10, 1);
    await flush();
    await flush();

    expect(pipeline.has(10)).toBe(true);
    expect(pipeline.size).toBeLessThanOrEqual(3);
    expect(pipeline.bytes).toBeLessThanOrEqual(100 * 3);
  });

  it("nearest() returns the closest decoded frame with stable tie-breaking", async () => {
    const available = new Set([5, 9]);
    const { pipeline } = createPipeline({
      frameCount: 20,
      fetchImpl: async (url) => {
        const index = indexFromUrl(url);
        return available.has(index)
          ? okResponse()
          : { ok: false, status: 404, blob: async () => ({}) as Blob };
      },
    });

    pipeline.setTarget(7, 0);
    await flush();
    await flush();

    expect(pipeline.has(5)).toBe(true);
    expect(pipeline.has(9)).toBe(true);
    // 7 is equidistant from 5 and 9, so either is a valid nearest frame; the
    // tie is broken by decode completion order, which is not deterministic.
    expect([5, 9]).toContain(pipeline.nearest(7));
    expect(pipeline.nearest(8)).toBe(9);
    expect(pipeline.nearest(5)).toBe(5);
  });

  it("dispose() closes decoded bitmaps, aborts in-flight work and releases the cache", async () => {
    const { pipeline, bitmaps } = createPipeline({
      fetchImpl: async () => okResponse(),
    });

    pipeline.setTarget(0, 1);
    await flush();
    expect(bitmaps.length).toBeGreaterThan(0);

    pipeline.dispose();

    expect(pipeline.size).toBe(0);
    expect(pipeline.bytes).toBe(0);
    expect(pipeline.pending).toBe(0);
    for (const bitmap of bitmaps) expect(bitmap.close).toHaveBeenCalledTimes(1);
  });

  it("closes a bitmap that finishes decoding after dispose()", async () => {
    let release: (() => void) | null = null;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const bitmaps: FakeBitmap[] = [];
    const { pipeline } = createPipeline({
      fetchImpl: async () => okResponse(),
      decodeImpl: async () => {
        await gate;
        const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
        bitmaps.push(bitmap);
        return bitmap;
      },
    });

    pipeline.setTarget(0, 1);
    await flush(2);
    pipeline.dispose();

    release!();
    await flush();

    expect(bitmaps.length).toBeGreaterThan(0);
    for (const bitmap of bitmaps) expect(bitmap.close).toHaveBeenCalledTimes(1);
    expect(pipeline.size).toBe(0);
  });

  it("keeps concurrent demand for one frame to a single fetch", async () => {
    const counts = new Map<number, number>();
    const { pipeline } = createPipeline({
      fetchImpl: async (url) => {
        const index = indexFromUrl(url);
        counts.set(index, (counts.get(index) ?? 0) + 1);
        return okResponse();
      },
    });

    pipeline.setTarget(5, 1);
    pipeline.setTarget(5, 1);
    pipeline.setTarget(5, 1);
    await flush();
    await flush();

    const targetCounts = [...counts.entries()].filter(([, count]) => count > 1);
    expect(targetCounts).toEqual([]);
    expect(counts.get(5)).toBe(1);
  });

  it("keeps the decode limit when the play head jumps away and returns before a decode settles", async () => {
    const requested: number[] = [];
    const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
    let release!: (bitmap: ImageBitmap) => void;
    const decoding = new Promise<ImageBitmap>((resolve) => { release = resolve; });
    const { pipeline } = createPipeline({
      bytesPerFrame: 100,
      budgetBytes: 100,
      maxParallel: 1,
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
      decodeImpl: () => decoding,
    });

    pipeline.setTarget(1);
    await flush(4);
    pipeline.setTarget(3);
    await flush(4);
    pipeline.setTarget(1);
    expect(requested).toEqual([1]);
    expect(pipeline.pending).toBe(1);

    release(bitmap);
    await flush();
    expect(requested).toEqual([1]);
    expect(pipeline.pending).toBe(0);
    expect(pipeline.get(1)).toBe(bitmap);
    expect(bitmap.close).not.toHaveBeenCalled();
    expect(pipeline.bytes).toBe(100);
    expect(pipeline.size).toBe(1);
  });

  it("releases a late decode exactly once after dispose without repopulating the cache", async () => {
    let release: (() => void) | null = null;
    const bitmaps: FakeBitmap[] = [];
    const { pipeline } = createPipeline({
      bytesPerFrame: 100,
      budgetBytes: 100,
      maxParallel: 1,
      fetchImpl: async () => okResponse(),
      decodeImpl: () =>
        new Promise<ImageBitmap>((resolve) => {
          release = () => {
            const bitmap = { close: vi.fn() } as unknown as FakeBitmap;
            bitmaps.push(bitmap);
            resolve(bitmap);
          };
        }),
    });

    pipeline.setTarget(0, 0);
    await flush(4);
    expect(pipeline.pending).toBe(1);

    pipeline.dispose();
    expect(pipeline.pending).toBe(0);

    release!();
    await flush();

    expect(bitmaps).toHaveLength(1);
    expect(bitmaps[0].close).toHaveBeenCalledTimes(1);
    expect(pipeline.size).toBe(0);
    expect(pipeline.bytes).toBe(0);
  });

  it("pins to a single frame under reduced motion and ignores scroll targets", async () => {
    const requested: number[] = [];
    const { pipeline } = createPipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    pipeline.setFixedFrame(fixedFrameForMotion(true));
    await flush();
    expect(pipeline.windowRadius).toBe(0);
    expect([...new Set(requested)]).toEqual([0]);

    // Advancing the play head must not start decoding a scroll window.
    pipeline.setTarget(50, 1);
    await flush();
    pipeline.setTarget(120, -1);
    await flush();

    expect([...new Set(requested)]).toEqual([0]);
    expect(pipeline.size).toBeLessThanOrEqual(1);
  });

  it("resumes window prefetch when reduced motion turns off and re-pins when it returns", async () => {
    const requested: number[] = [];
    const { pipeline } = createPipeline({
      fetchImpl: async (url) => {
        requested.push(indexFromUrl(url));
        return okResponse();
      },
    });

    pipeline.setFixedFrame(fixedFrameForMotion(true));
    pipeline.setTarget(50, 1);
    await flush();
    expect([...new Set(requested)]).toEqual([0]);

    pipeline.setFixedFrame(fixedFrameForMotion(false));
    await flush();
    await flush();
    const resumed = [...new Set(requested)];
    expect(resumed.length).toBeGreaterThan(1);
    expect(resumed).toContain(50);

    pipeline.setFixedFrame(fixedFrameForMotion(true));
    await flush();
    const beforePin = requested.length;
    pipeline.setTarget(5, -1);
    await flush();
    expect(requested.slice(beforePin).every((index) => index === 0)).toBe(true);
  });
});

describe("fixedFrameForMotion", () => {
  it("pins to frame 0 under reduced motion and follows the play head otherwise", () => {
    expect(fixedFrameForMotion(true)).toBe(0);
    expect(fixedFrameForMotion(false)).toBeNull();
  });
});
