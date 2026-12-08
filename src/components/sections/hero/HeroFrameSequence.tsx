"use client";

import { useEffect, useRef } from "react";

import { FramePipeline, type PipelineDirection } from "./framePipeline";

const FRAME_DIR = "/hero/frames-v1";
const FRAME_COUNT = 187;
// Every WebP uses the same centered 480×816 crop of the original 1920×1080
// canvas. The shared crop preserves the character's original motion and framing.
const SOURCE_HEIGHT = 1080;
const FRAME_WIDTH = 480;
const FRAME_HEIGHT = 816;
const BYTES_PER_FRAME = FRAME_WIDTH * FRAME_HEIGHT * 4;
const DESKTOP_CACHE_BYTES = 48 * 1024 * 1024;
const MOBILE_CACHE_BYTES = 24 * 1024 * 1024;
const PREFETCH_RADIUS = 8;
const MAX_PARALLEL_LOADS = 3;
// The preview sheet contains every third frame, starting at 0, in row order.
const PREVIEW_STEP = 3;
const PREVIEW_COLUMNS = 9;
const PREVIEW_WIDTH = 120;
const PREVIEW_HEIGHT = 204;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

const frameUrl = (index: number) =>
  `${FRAME_DIR}/${String(index).padStart(3, "0")}.webp`;

const FIRST_FRAME_URL = frameUrl(0);

/**
 * Single source of truth for the pipeline's motion policy: under reduced motion
 * the hero is one static frame, so the pipeline is pinned to frame 0 (no scroll
 * window is ever decoded); otherwise it follows the scroll play head. Exported
 * so the policy can be unit-tested without a DOM.
 */
export const fixedFrameForMotion = (prefersReducedMotion: boolean): number | null =>
  prefersReducedMotion ? 0 : null;

export interface HeroFrameSequenceProps {
  trackRef: React.RefObject<HTMLDivElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
}

export function HeroFrameSequence({ trackRef, stageRef }: HeroFrameSequenceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!canvas || !box || !track || !stage) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const isMobile = () => window.innerWidth < 768;
    const byteBudget = () =>
      isMobile() ? MOBILE_CACHE_BYTES : DESKTOP_CACHE_BYTES;

    let playHead = 0;
    let direction: PipelineDirection = 1;
    let lastDrawn = -1;
    let lastDrawWasPreview = false;
    let previewImage: HTMLImageElement | null = null;
    let previewRequested = false;
    let raf = 0;
    let trackTop = 0;
    let travel = 1;
    let surfaceReady = false;
    let canvasPainted = false;
    let disposed = false;

    const onCanvasPainted = () => {
      if (canvasPainted) return;
      canvasPainted = true;
      box.classList.add("hero-frames--painted");
    };

    /**
     * Geometry is cached rather than read during render: reading clientWidth
     * inside the animation frame forced a synchronous layout on every decode
     * completion in the old pipeline. The ResizeObserver and window resize
     * event call this instead.
     */
    const updateSurface = () => {
      const boxH = box.clientHeight;
      if (boxH <= 0) {
        surfaceReady = false;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Rasterize only the cropped area and cap the buffer at native detail.
      const scale = Math.min((boxH / SOURCE_HEIGHT) * dpr, 1);
      const bw = Math.max(1, Math.round(FRAME_WIDTH * scale));
      const bh = Math.max(1, Math.round(FRAME_HEIGHT * scale));

      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        // Resizing a canvas clears it, so the current frame must be repainted.
        lastDrawn = -1;
      }
      // Replace the entire previous image, including its transparent pixels.
      ctx.globalCompositeOperation = "copy";
      ctx.imageSmoothingQuality = "medium";
      surfaceReady = true;
    };

    const render = () => {
      if (!surfaceReady) return;

      const pinned = reducedMotion.matches;
      const target = pinned
        ? pipeline.has(0)
          ? 0
          : null
        : pipeline.has(playHead)
          ? playHead
          : pipeline.nearest(playHead);

      // Keep the pose moving while the network catches up with the scroll.
      if (!pinned && previewImage && (target === null || Math.abs(target - playHead) > 2)) {
        const tile = Math.round(playHead / PREVIEW_STEP);
        const previewFrame = tile * PREVIEW_STEP;
        if (lastDrawWasPreview && lastDrawn === previewFrame) return;
        ctx.drawImage(
          previewImage,
          (tile % PREVIEW_COLUMNS) * PREVIEW_WIDTH,
          Math.floor(tile / PREVIEW_COLUMNS) * PREVIEW_HEIGHT,
          PREVIEW_WIDTH,
          PREVIEW_HEIGHT,
          0, 0, canvas.width, canvas.height,
        );
        lastDrawWasPreview = true;
        lastDrawn = previewFrame;
        onCanvasPainted();
        return;
      }

      if (target === null || (!lastDrawWasPreview && target === lastDrawn)) return;
      const bitmap = pipeline.get(target);
      if (!bitmap) return;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      lastDrawWasPreview = false;
      lastDrawn = target;
      onCanvasPainted();
    };

    const measure = () => {
      trackTop = track.getBoundingClientRect().top + window.scrollY;
      travel = Math.max(1, track.offsetHeight - stage.offsetHeight);
    };

    const frameFromScroll = () =>
      Math.round(clamp01((window.scrollY - trackTop) / travel) * (FRAME_COUNT - 1));

    let needsSync = true;

    const scheduleRender = () => {
      if (raf || disposed) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const next = frameFromScroll();
        if (next !== playHead || needsSync) {
          if (next !== playHead) direction = next > playHead ? 1 : -1;
          playHead = next;
          needsSync = false;
          pipeline.setTarget(playHead, direction);
        }
        render();
      });
    };

    const pipeline = new FramePipeline({
      frameCount: FRAME_COUNT,
      bytesPerFrame: BYTES_PER_FRAME,
      budgetBytes: byteBudget,
      prefetchRadius: PREFETCH_RADIUS,
      maxParallel: MAX_PARALLEL_LOADS,
      urlFor: frameUrl,
      // Scroll and decode completions share one paint per display tick.
      onDecoded: scheduleRender,
    });

    const onScroll = () => {
      if (reducedMotion.matches) return;
      const scrollY = window.scrollY;
      if (playHead === 0 && scrollY <= trackTop) return;
      if (playHead === FRAME_COUNT - 1 && scrollY >= trackTop + travel) return;
      scheduleRender();
    };
    const onResize = () => {
      measure();
      updateSurface();
      needsSync = true;
      scheduleRender();
    };
    const loadPreview = () => {
      if (reducedMotion.matches || previewRequested) return;
      previewRequested = true;
      const image = new Image();
      image.src = `${FRAME_DIR}/preview.webp`;
      void image.decode().then(() => {
        if (disposed) return;
        previewImage = image;
        scheduleRender();
      }).catch(() => {
        // The full-size sequence and poster still render if the preview fails.
      });
    };
    const applyMotionPreference = () => {
      pipeline.setFixedFrame(fixedFrameForMotion(reducedMotion.matches));
      loadPreview();
    };
    const onMotionPreferenceChange = () => {
      if (reducedMotion.matches && (lastDrawn !== 0 || lastDrawWasPreview)) {
        canvasPainted = false;
        lastDrawn = -1;
        box.classList.remove("hero-frames--painted");
      }
      applyMotionPreference();
      onResize();
    };

    measure();
    updateSurface();
    playHead = frameFromScroll();

    // Both listeners are always attached. Reduced motion is handled by pinning
    // the pipeline (applyMotionPreference), not by conditional wiring, so a
    // runtime preference change never adds or removes listeners (no duplicates).
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    reducedMotion.addEventListener("change", onMotionPreferenceChange);

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(box);
    resizeObserver.observe(track);

    applyMotionPreference();
    scheduleRender();

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      reducedMotion.removeEventListener("change", onMotionPreferenceChange);
      resizeObserver.disconnect();
      pipeline.dispose();
      box.classList.remove("hero-frames--painted");
    };
  }, [trackRef, stageRef]);

  return (
    <div ref={boxRef} className="hero-frames" data-hero-frames>
      {/* Single-element first-frame paint so the hero is never blank before the
          canvas decodes. Hidden by CSS once the canvas has painted, so it can
          never ghost behind a later frame. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- deliberate: a raw
          img paints frame 0 from the HTTP cache with no optimizer round-trip,
          and is removed by CSS the moment the canvas paints. next/image would
          add latency exactly where this hero needs to be non-blank. */}
      <img
        className="hero-frames-placeholder"
        src={FIRST_FRAME_URL}
        alt=""
        aria-hidden="true"
        decoding="async"
        fetchPriority="high"
        crossOrigin="anonymous"
        draggable={false}
      />
      <canvas
        ref={canvasRef}
        className="hero-frames-canvas"
        role="presentation"
        aria-hidden="true"
      />
    </div>
  );
}
