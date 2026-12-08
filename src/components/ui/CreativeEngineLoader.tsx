"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const SESSION_KEY = "ay-creative-engine-booted";
const INTRO_MS = 850;
const CELLS = Array.from({ length: 12 }, (_, i) => i);

export function CreativeEngineLoader({ children }: { children: React.ReactNode }) {
  const [showIntro, setShowIntro] = useState(false);

  useEffect(() => {
    if (window.location.hash || window.scrollY > 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
      sessionStorage.setItem(SESSION_KEY, "true");
    } catch {
      // Show the intro for this visit when storage is unavailable.
    }

    const frame = requestAnimationFrame(() => setShowIntro(true));
    const dismiss = () => {
      cancelAnimationFrame(frame);
      setShowIntro(false);
    };
    const timer = window.setTimeout(dismiss, INTRO_MS);
    window.addEventListener("pointerdown", dismiss, { once: true });
    window.addEventListener("keydown", dismiss, { once: true });
    window.addEventListener("scroll", dismiss, { once: true, passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("scroll", dismiss);
    };
  }, []);

  return (
    <>
      {showIntro && (
        <div className="boot-overlay boot-overlay--ready" aria-hidden="true">
          <div className="boot-scanlines" />
          <div className="boot-stars" />
          <div className="boot-grid" />
          <div className="boot-content">
            <div className="boot-logo">
              <Image
                src="/images/logo.svg"
                alt=""
                width={72}
                height={72}
                className="boot-logo-img"
                unoptimized
              />
            </div>
            <p className="boot-tagline">MAKE IDEAS MATTER</p>
            <div className="boot-bar-frame">
              <div className="boot-bar boot-bar--ready">
                {CELLS.map((cell) => <div key={cell} className="boot-cell boot-cell--active" />)}
              </div>
            </div>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
