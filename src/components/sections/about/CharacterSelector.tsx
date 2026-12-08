"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import Image from "next/image";

const characters = [
  { src: "/images/about/characters/character-01-v3.png", alt: "Amr Yousry pixel character with camera" },
  { src: "/images/about/characters/character-02-v3.png", alt: "Amr Yousry pixel character alternate outfit" },
  { src: "/images/about/characters/character-03-v3.png", alt: "Amr Yousry pixel character creative designer setup" },
  { src: "/images/about/characters/character-04-v3.png", alt: "Amr Yousry pixel character sports outfit" },
  { src: "/images/about/characters/character-05-v3.png", alt: "Amr Yousry pixel character additional profile outfit" },
];

const slideVariants = {
  enter: (dir: number) => ({
    x: dir * 120,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      x: { duration: 0.2, ease: [0.23, 1, 0.32, 1] as const },
      opacity: { duration: 0.15, ease: "linear" as const },
    },
  },
  exit: (dir: number) => ({
    x: dir * -120,
    opacity: 0,
    transition: {
      x: { duration: 0.12, ease: [0.23, 1, 0.32, 1] as const },
      opacity: { duration: 0.1, ease: "linear" as const },
    },
  }),
};

const reducedVariants = {
  enter: { opacity: 0 },
  center: {
    opacity: 1,
    transition: { duration: 0.15 },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.1 },
  },
};

export default function CharacterSelector() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const total = characters.length;
  const showArrows = total > 1;

  useEffect(() => {
    const img = new window.Image();
    img.src = characters[0].src;
    const t = setTimeout(() => {
      [1, total - 1].forEach((idx) => {
        const preload = new window.Image();
        preload.src = characters[idx].src;
      });
    }, 2000);
    return () => {
      clearTimeout(t);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, [total]);

  const selectCharacter = useCallback((index: number, dir: number) => {
    if (isTransitioningRef.current || index === currentIndex) return;
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    setDirection(dir);
    setCurrentIndex(index);
    transitionTimerRef.current = setTimeout(() => {
      isTransitioningRef.current = false;
      setIsTransitioning(false);
    }, 250);
  }, [currentIndex]);

  const handleTransition = (direction: "next" | "prev") => {
    const dir = direction === "next" ? 1 : -1;
    selectCharacter((currentIndex + dir + total) % total, dir);
  };

  const variants = shouldReduceMotion ? reducedVariants : slideVariants;

  return (
    <div className="player-selector relative w-full h-full flex flex-col overflow-hidden">
      <div className="player-selector-viewport relative flex-1 w-full min-h-0 overflow-hidden">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 w-full h-full flex items-center justify-center"
          >
            <div className="relative w-full h-full">
              <Image
                src={characters[currentIndex].src}
                alt={characters[currentIndex].alt}
                fill
                className="object-contain image-pixel"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 40vw, 33vw"
                unoptimized
              />
            </div>
          </motion.div>
        </AnimatePresence>

        {showArrows && (
          <button
            onClick={() => handleTransition('prev')}
            disabled={isTransitioning}
            aria-label="Previous character"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-20 font-pixel text-accent text-xl bg-media-placeholder border border-line-soft hover:border-accent active:border-accent w-11 h-11 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-brand-blue"
          >
            ‹
          </button>
        )}

        {showArrows && (
          <button
            onClick={() => handleTransition('next')}
            disabled={isTransitioning}
            aria-label="Next character"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-20 font-pixel text-accent text-xl bg-media-placeholder border border-line-soft hover:border-accent active:border-accent w-11 h-11 flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-brand-blue"
          >
            ›
          </button>
        )}
      </div>

      <div className="player-character-controls">
        <p className="player-character-counter" aria-live="polite" aria-atomic="true">Appearance <span>{String(currentIndex + 1).padStart(2, "0")}</span> / {String(total).padStart(2, "0")}</p>
        <div className="player-appearance-list" role="group" aria-label="Character appearances">
          {characters.map((character, index) => (
            <button key={character.src} type="button" aria-label={`Choose appearance ${index + 1}`} aria-pressed={currentIndex === index} disabled={isTransitioning} onClick={() => selectCharacter(index, index > currentIndex ? 1 : -1)}>
              <Image src={character.src} alt="" width={48} height={60} unoptimized />
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
