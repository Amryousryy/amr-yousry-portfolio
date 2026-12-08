"use client";

import { useEffect, useRef } from "react";

/** Smooth cursor glow that only animates while the pointer moves. */
export function HeroAmbience() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(any-hover: hover) and (any-pointer: fine)").matches) return;

    const glow = glowRef.current;
    const section = document.querySelector("[data-hero-section]");
    if (!glow || !section) return;

    let raf = 0;
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };

    const tick = () => {
      raf = 0;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const moving = Math.max(Math.abs(dx), Math.abs(dy)) > 0.5;
      current.x = moving ? current.x + dx * 0.03 : target.x;
      current.y = moving ? current.y + dy * 0.03 : target.y;
      glow.style.transform = `translate(${current.x - 225}px, ${current.y - 225}px)`;
      if (moving) raf = requestAnimationFrame(tick);
    };

    const handleMouseMove = (event: Event) => {
      const mouse = event as MouseEvent;
      const rect = section.getBoundingClientRect();
      target.x = mouse.clientX - rect.left;
      target.y = mouse.clientY - rect.top;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const handleMouseEnter = () => glow.classList.add("hero-cursor-glow--active");
    const handleMouseLeave = () => {
      glow.classList.remove("hero-cursor-glow--active");
      cancelAnimationFrame(raf);
      raf = 0;
    };

    section.addEventListener("mousemove", handleMouseMove, { passive: true });
    section.addEventListener("mouseenter", handleMouseEnter, { passive: true });
    section.addEventListener("mouseleave", handleMouseLeave, { passive: true });

    return () => {
      section.removeEventListener("mousemove", handleMouseMove);
      section.removeEventListener("mouseenter", handleMouseEnter);
      section.removeEventListener("mouseleave", handleMouseLeave);
      handleMouseLeave();
    };
  }, []);

  return <div ref={glowRef} className="hero-cursor-glow" aria-hidden="true" />;
}
