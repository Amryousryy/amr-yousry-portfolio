"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Lightbulb } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PixelButton } from "@/components/ui/pixel-button";
import { HeroFrameSequence } from "./HeroFrameSequence";
import { event } from "@/lib/analytics";

export interface HeroContent {
  headline: string;
  subheadline: string;
  primaryCTA: string;
  primaryCTALink: string;
  secondaryCTA: string;
  secondaryCTALink: string;
}

const DEFAULT_CONTENT: HeroContent = {
  headline: "MAKE IDEAS\nMATTER",
  subheadline: "Creative direction, filmmaking and motion design. From the first idea to the final frame.",
  primaryCTA: "Start a Project",
  primaryCTALink: "/#contact",
  secondaryCTA: "View Missions",
  secondaryCTALink: "/#projects",
};

export default function HeroSection({ content = DEFAULT_CONTENT }: { content?: HeroContent }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [lightsOn, setLightsOn] = useState(true);

  return (
    <div id="studio" ref={trackRef} className="hero-scroll-track studio-track">
      <div ref={stageRef} className="hero-scroll-stage studio-stage">
        <section className={`studio-hero ${lightsOn ? "" : "studio-hero--dim"}`} aria-label="Amr Yousry's creative studio" data-hero-section>
          <div className="studio-scenery" aria-hidden="true">
            <Image src="/images/studio/creative-rooftop.webp" alt="" fill priority sizes="100vw" className="studio-backdrop" />
            <div className="studio-shade" />
            <div className="studio-light" />
          </div>
          <Container className="studio-composition">
            <div className="studio-copy">
              <p className="studio-eyebrow"><span aria-hidden="true" /> Multimedia designer & filmmaker</p>
              <h1 className="studio-title">
                {content.headline.split("\n").filter(Boolean).map((line, index) => (
                  <span key={`${line}-${index}`}>{line}</span>
                ))}
              </h1>
              <p className="studio-description">{content.subheadline}</p>
              <div className="studio-actions">
                <PixelButton href={content.secondaryCTALink} className="studio-button" onClick={() => event("hero_cta_click", { cta_label: content.secondaryCTA, cta_destination: content.secondaryCTALink })}>
                  {content.secondaryCTA} <ArrowDown size={16} aria-hidden="true" />
                </PixelButton>
                <PixelButton href={content.primaryCTALink} variant="outline" className="studio-button studio-button--quiet" onClick={() => event("hero_cta_click", { cta_label: content.primaryCTA, cta_destination: content.primaryCTALink })}>
                  {content.primaryCTA} <ArrowUpRight size={17} aria-hidden="true" />
                </PixelButton>
              </div>
            </div>
            <div className="studio-character">
              <HeroFrameSequence trackRef={trackRef} stageRef={stageRef} />
              <div className="studio-character-shadow" aria-hidden="true" />
            </div>
          </Container>
          <div className="studio-footer">
            <a href="#projects" className="studio-scroll-link"><ArrowDown size={14} aria-hidden="true" /> Scroll to explore the work</a>
            <button type="button" className="studio-light-toggle" aria-pressed={lightsOn} onClick={() => setLightsOn(!lightsOn)}>
              <Lightbulb size={15} aria-hidden="true" /> Studio lights <span>{lightsOn ? "ON" : "OFF"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
