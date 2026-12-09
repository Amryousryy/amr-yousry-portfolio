/**
 * Load frames around the play head within a decoded-byte budget. A loading
 * slot covers both the fetch and the decode, including decodes that finish
 * after the play head moves. Only the network portion can be cancelled.
 */

export type PipelineDirection = 1 | -1 | 0;

export interface FrameResponse {
  ok: boolean;
  status: number;
  blob(): Promise<Blob>;
}

export interface FramePipelineOptions {
  frameCount: number;
  bytesPerFrame: number;
  /** Total decoded-bitmap byte budget; re-evaluated on every run. */
  budgetBytes: () => number;
  /** Upper bound on frames held either side of the play head. */
  prefetchRadius: number;
  /** Concurrent fetch+decode operations. */
  maxParallel: number;
  /** Atlas requests cover multiple poses; finish them across fast seeks. */
  cancelObsolete?: boolean;
  urlFor: (index: number) => string;
  fetchImpl?: (url: string, init: RequestInit) => Promise<FrameResponse>;
  decodeImpl?: (blob: Blob) => Promise<ImageBitmap>;
  /** Called after a bitmap becomes available (new decode or late completion). */
  onDecoded?: (index: number, bitmap: ImageBitmap) => void;
}

interface FrameLoad {
  controller: AbortController;
  decoding: boolean;
}

/** Transient failures are retried this many times before a frame is given up. */
const MAX_ATTEMPTS = 3;

/** A 4xx response will not change on retry, so the frame is abandoned at once. */
class PermanentFrameError extends Error {}

const defaultFetch = (url: string, init: RequestInit) => fetch(url, init);
const defaultDecode = (blob: Blob) => createImageBitmap(blob);

export class FramePipeline {
  private readonly decoded = new Map<number, ImageBitmap>();
  private readonly inflight = new Map<number, FrameLoad>();
  private readonly attempts = new Map<number, number>();
  private readonly failed = new Set<number>();
  private readonly fetchImpl: (url: string, init: RequestInit) => Promise<FrameResponse>;
  private readonly decodeImpl: (blob: Blob) => Promise<ImageBitmap>;
  private readonly onDecoded: (index: number, bitmap: ImageBitmap) => void;
  private decodedBytes = 0;
  private target = 0;
  private direction: PipelineDirection = 0;
  private disposed = false;
  /** Frame the pipeline is pinned to under reduced motion; null = follow target. */
  private fixed: number | null = null;

  constructor(private readonly options: FramePipelineOptions) {
    this.fetchImpl = options.fetchImpl ?? defaultFetch;
    this.decodeImpl = options.decodeImpl ?? defaultDecode;
    this.onDecoded = options.onDecoded ?? (() => {});
  }

  get bytes() {
    return this.decodedBytes;
  }

  get size() {
    return this.decoded.size;
  }

  get pending() {
    return this.inflight.size;
  }

  /** Radius actually in force, after the byte budget and pinned frame have had their say. */
  get windowRadius() {
    return this.effectiveRadius();
  }

  failedFrames() {
    return [...this.failed].sort((a, b) => a - b);
  }

  has(index: number) {
    return this.decoded.has(index);
  }

  get(index: number) {
    return this.decoded.get(index) ?? null;
  }

  /** Closest already-decoded frame, so the character never disappears. */
  nearest(index: number): number | null {
    let best: number | null = null;
    let bestDistance = Infinity;
    for (const candidate of this.decoded.keys()) {
      const distance = Math.abs(candidate - index);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }
    return best;
  }

  setTarget(index: number, direction: PipelineDirection = 0) {
    if (this.disposed) return;
    this.target = Math.min(this.options.frameCount - 1, Math.max(0, index));
    this.direction = direction;
    this.pump();
  }

  /**
   * Pin the pipeline to a single frame (used under reduced motion). While pinned
   * the demand window collapses to that one frame, so scrolling can no longer
   * drive any further decoding. Pass null to resume scroll-driven prefetching.
   */
  setFixedFrame(index: number | null) {
    if (this.disposed) return;
    const next =
      index === null
        ? null
        : Math.min(this.options.frameCount - 1, Math.max(0, index));
    if (next === this.fixed) return;
    this.fixed = next;
    this.pump();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const { controller } of this.inflight.values()) controller.abort();
    this.inflight.clear();
    for (const bitmap of this.decoded.values()) bitmap.close();
    this.decoded.clear();
    this.attempts.clear();
    this.failed.clear();
    this.decodedBytes = 0;
  }

  /** Frames the byte budget can hold, at least one. */
  private capacity() {
    return Math.max(
      1,
      Math.floor(this.options.budgetBytes() / this.options.bytesPerFrame),
    );
  }

  /** 2 * radius + 1 frames never exceeds the capacity, so no in-window churn. */
  private radius() {
    return Math.min(
      this.options.prefetchRadius,
      Math.max(0, Math.floor((this.capacity() - 1) / 2)),
    );
  }

  /** The frame the pipeline should hold: a pinned frame under reduced motion, else the play head. */
  private effectiveTarget() {
    return this.fixed ?? this.target;
  }

  /** A pinned frame has no prefetch neighbours, so no scroll window is decoded. */
  private effectiveRadius() {
    return this.fixed === null ? this.radius() : 0;
  }

  private pump() {
    if (this.disposed) return;

    // The budget may have changed (viewport class), so trim before requesting.
    this.evict();

    const target = this.effectiveTarget();
    const radius = this.effectiveRadius();

    // Keep each slot until it settles, even after aborting the network request.
    for (const [index, load] of this.inflight) {
      if (this.options.cancelObsolete !== false && !load.decoding && Math.abs(index - target) > radius) {
        load.controller.abort();
      }
    }

    this.request(target);

    if (radius === 0) return;

    const forward = this.direction >= 0;
    const backward = this.direction <= 0;
    for (let distance = 1; distance <= radius; distance++) {
      if (this.inflight.size >= this.options.maxParallel) return;
      if (forward) this.request(target + distance);
      if (backward) this.request(target - distance);
    }
  }

  private request(index: number) {
    if (this.disposed) return;
    if (index < 0 || index >= this.options.frameCount) return;
    if (Math.abs(index - this.effectiveTarget()) > this.effectiveRadius()) return;
    if (this.decoded.has(index)) return;
    if (this.inflight.has(index)) return;
    if (this.failed.has(index)) return;
    if (this.inflight.size >= this.options.maxParallel) return;

    const load = { controller: new AbortController(), decoding: false };
    this.inflight.set(index, load);
    void this.decode(index, load);
  }

  private async decode(index: number, load: FrameLoad) {
    const { signal } = load.controller;
    try {
      const response = await this.fetchImpl(this.options.urlFor(index), {
        cache: "force-cache",
        signal,
      });
      if (!response.ok) {
        const message = `frame ${index}: HTTP ${response.status}`;
        if (response.status >= 400 && response.status < 500) {
          throw new PermanentFrameError(message);
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      if (signal.aborted) return;
      load.decoding = true;
      const bitmap = await this.decodeImpl(blob);
      if (this.disposed) {
        bitmap.close();
        return;
      }

      this.decoded.set(index, bitmap);
      this.decodedBytes += this.options.bytesPerFrame;
      this.attempts.delete(index);
      this.failed.delete(index);
      this.evict();
      this.onDecoded(index, bitmap);
    } catch (error) {
      // A cancelled fetch is not a failure: the frame stays eligible and is
      // requested again if the play head returns to it.
      if (signal.aborted) return;
      if (error instanceof PermanentFrameError) {
        this.failed.add(index);
        return;
      }
      const attempts = (this.attempts.get(index) ?? 0) + 1;
      this.attempts.set(index, attempts);
      if (attempts >= MAX_ATTEMPTS) this.failed.add(index);
    } finally {
      this.inflight.delete(index);
      this.pump();
    }
  }

  /**
   * Enforced by the measured byte budget rather than a frame count: evict
   * whichever decoded frame is furthest from the play head, never the play head
   * itself. The working set therefore tracks the user instead of growing.
   */
  private evict() {
    const budget = this.options.budgetBytes();
    const target = this.effectiveTarget();
    while (this.decoded.size > 1 && this.decodedBytes > budget) {
      let victim = -1;
      let worst = -1;
      for (const index of this.decoded.keys()) {
        if (index === target) continue;
        const distance = Math.abs(index - target);
        if (distance > worst) {
          worst = distance;
          victim = index;
        }
      }
      if (victim === -1) break;
      this.decoded.get(victim)?.close();
      this.decoded.delete(victim);
      this.decodedBytes -= this.options.bytesPerFrame;
    }
  }
}
