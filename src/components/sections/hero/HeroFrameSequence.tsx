"use client";

import { useEffect, useRef } from "react";

import { FramePipeline, type PipelineDirection } from "./framePipeline";
import { createFrameDecoder } from "./frameDecoder";

const FRAME_DIR = "/hero/frames-v1";
const FRAME_COUNT = 187;
// Every WebP uses the same centered 480×816 crop of the original 1920×1080
// canvas. The shared crop preserves the character's original motion and framing.
const FRAME_WIDTH = 480;
const FRAME_HEIGHT = 816;
const BYTES_PER_FRAME = FRAME_WIDTH * FRAME_HEIGHT * 4;
const DESKTOP_CACHE_BYTES = 48 * 1024 * 1024;
const MOBILE_CACHE_BYTES = 24 * 1024 * 1024;
const PREFETCH_RADIUS = 8;
const MAX_PARALLEL_LOADS = 3;
// Every third pose at its original resolution. Small 2x2 textures avoid both
// the old 120px preview upscaling and one enormous mobile GPU allocation.
const ATLAS_STEP = 3;
const ATLAS_POSES = 4;
const ATLAS_COUNT = Math.ceil(Math.ceil(FRAME_COUNT / ATLAS_STEP) / ATLAS_POSES);
const BYTES_PER_ATLAS = BYTES_PER_FRAME * ATLAS_POSES;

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
    const decoder = createFrameDecoder();

    const isMobile = () => window.innerWidth < 768;
    const byteBudget = () =>
      isMobile() ? MOBILE_CACHE_BYTES : DESKTOP_CACHE_BYTES;

    let playHead = 0;
    let direction: PipelineDirection = 1;
    let lastDrawn = -1;
    let lastDrawWasAtlas = false;
    let atlasPipeline: FramePipeline | null = null;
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
      const surface = canvas.getBoundingClientRect();
      if (surface.height <= 0) {
        surfaceReady = false;
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      // Match the actual CSS surface, which differs between desktop/mobile,
      // rather than estimating it from the old full-canvas composition.
      const scale = Math.min((surface.height / FRAME_HEIGHT) * dpr, 1);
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
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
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

      // A nearby full-quality key pose keeps fast scrolling responsive without
      // changing the character's resolution while individual frames catch up.
      const tile = Math.round(playHead / ATLAS_STEP);
      const sheet = Math.floor(tile / ATLAS_POSES);
      const availableSheet = atlasPipeline?.nearest(sheet) ?? null;
      const atlas = availableSheet === null ? null : atlasPipeline?.get(availableSheet);
      const availableTile = availableSheet === null ? tile : Math.min(
        Math.ceil(FRAME_COUNT / ATLAS_STEP) - 1,
        Math.max(availableSheet * ATLAS_POSES, Math.min(tile, availableSheet * ATLAS_POSES + ATLAS_POSES - 1)),
      );
      const atlasFrame = availableTile * ATLAS_STEP;
      if (!pinned && atlas && (target === null || Math.abs(atlasFrame - playHead) < Math.abs(target - playHead))) {
        if (lastDrawWasAtlas && lastDrawn === atlasFrame) return;
        const slot = availableTile % ATLAS_POSES;
        ctx.drawImage(
          atlas,
          (slot % 2) * FRAME_WIDTH,
          Math.floor(slot / 2) * FRAME_HEIGHT,
          FRAME_WIDTH,
          FRAME_HEIGHT,
          0, 0, canvas.width, canvas.height,
        );
        lastDrawWasAtlas = true;
        lastDrawn = atlasFrame;
        onCanvasPainted();
        return;
      }

      if (target === null || (!lastDrawWasAtlas && target === lastDrawn)) return;
      const bitmap = pipeline.get(target);
      if (!bitmap) return;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      lastDrawWasAtlas = false;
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
          atlasPipeline?.setTarget(Math.floor(Math.round(playHead / ATLAS_STEP) / ATLAS_POSES), direction);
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
      decodeImpl: (blob) => decoder.decode(blob),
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
    const applyMotionPreference = () => {
      pipeline.setFixedFrame(fixedFrameForMotion(reducedMotion.matches));
      if (reducedMotion.matches) {
        atlasPipeline?.dispose();
        atlasPipeline = null;
        return;
      }
      atlasPipeline ??= new FramePipeline({
        frameCount: ATLAS_COUNT,
        bytesPerFrame: BYTES_PER_ATLAS,
        // Three mobile textures total ~18 MiB; no unbounded atlas residency.
        budgetBytes: () => BYTES_PER_ATLAS * (isMobile() ? 3 : 5),
        prefetchRadius: 1,
        maxParallel: 2,
        // Finish small shared textures instead of repeatedly cancelling them
        // when a swipe traverses more than one group before the network replies.
        cancelObsolete: false,
        urlFor: (index) => `/hero/atlases-v2/${String(index).padStart(3, "0")}.webp`,
        decodeImpl: (blob) => decoder.decode(blob),
        onDecoded: scheduleRender,
      });
      atlasPipeline.setTarget(Math.floor(Math.round(playHead / ATLAS_STEP) / ATLAS_POSES), direction);
    };
    const onMotionPreferenceChange = () => {
      if (reducedMotion.matches && (lastDrawn !== 0 || lastDrawWasAtlas)) {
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
      atlasPipeline?.dispose();
      decoder.dispose();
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
