"use client";

import { useRef } from "react";
import Image from "next/image";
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
  subheadline: "",
  primaryCTA: "START MISSION",
  primaryCTALink: "/#contact",
  secondaryCTA: "SELECT MISSION",
  secondaryCTALink: "/#projects",
};

export default function HeroSection({ content = DEFAULT_CONTENT }: { content?: HeroContent }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // Keep the approved mission actions stable when older CMS CTA slots are reversed.
  const workLink = content.secondaryCTALink === "/#projects" ? content.secondaryCTALink : DEFAULT_CONTENT.secondaryCTALink;
  const contactLink = content.primaryCTALink === "/#contact" ? content.primaryCTALink : DEFAULT_CONTENT.primaryCTALink;

  return (
    <div id="studio" ref={trackRef} className="hero-scroll-track studio-track">
      <div ref={stageRef} className="hero-scroll-stage studio-stage">
        <section className="studio-hero" aria-label="Amr Yousry's creative studio" data-hero-section>
          <div className="studio-scenery" aria-hidden="true">
            <Image src="/images/studio/creative-rooftop.webp" alt="" fill priority sizes="100vw" className="studio-backdrop" />
            <div className="studio-shade" />
            <div className="studio-light" />
          </div>
          <Container className="studio-composition">
            <div className="studio-copy">
              <h1 className="studio-title">
                <span>Make ideas</span><span>Matter</span>
              </h1>
              <div className="studio-actions">
                <PixelButton href={workLink} className="studio-button" onClick={() => event("hero_cta_click", { cta_label: "SELECT MISSION", cta_destination: workLink })}>
                  SELECT MISSION
                </PixelButton>
                <PixelButton href={contactLink} variant="outline" className="studio-button studio-button--quiet" onClick={() => event("hero_cta_click", { cta_label: "START MISSION", cta_destination: contactLink })}>
                  START MISSION
                </PixelButton>
              </div>
            </div>
            <div className="studio-character">
              <HeroFrameSequence trackRef={trackRef} stageRef={stageRef} />
              <div className="studio-character-shadow" aria-hidden="true" />
            </div>
          </Container>
        </section>
      </div>
    </div>
  );
}
