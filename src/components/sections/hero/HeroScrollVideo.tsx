"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion, useScroll } from "framer-motion";

const VIDEO_SRC = "/images/gemini_generated_video_8c35a003.mp4";

const FRAME_EPSILON = 1 / 30;

const SEEK_TOLERANCE = 0.01;

interface HeroScrollVideoProps {
  trackRef: React.RefObject<HTMLDivElement | null>;
}

export function HeroScrollVideo({ trackRef }: HeroScrollVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (prefersReducedMotion) {
      const settle = () => {
        if (Number.isFinite(video.duration)) video.currentTime = 0;
      };
      if (video.readyState >= 1) settle();
      else video.addEventListener("loadedmetadata", settle, { once: true });
      return () => video.removeEventListener("loadedmetadata", settle);
    }

    let raf = 0;
    let lastSeeked = -1;

    const seekToProgress = () => {
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      const progress = Math.min(1, Math.max(0, scrollYProgress.get()));
      const target = progress * Math.max(0, duration - FRAME_EPSILON);

      if (video.seeking) return;
      if (Math.abs(target - lastSeeked) < SEEK_TOLERANCE) return;

      lastSeeked = target;
      video.currentTime = target;
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      seekToProgress();
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [prefersReducedMotion, scrollYProgress]);

  return (
    <div className="hero-video-frame">
      <video
        ref={videoRef}
        className="hero-video"
        src={VIDEO_SRC}
        muted
        playsInline
        controls={false}
        preload="auto"
        loop={false}
        disablePictureInPicture
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  );
}
