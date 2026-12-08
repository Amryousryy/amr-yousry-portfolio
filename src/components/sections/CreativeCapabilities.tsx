"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Aperture, Film, Layers, WandSparkles } from "lucide-react";
import { Container } from "@/components/ui/container";

export interface CapabilityImage { category: string; image: string; title: string; slug: string; }

const disciplines = [
  { id: "filmmaking", title: "Film & production", subtitle: "Capture the feeling.", description: "Brand films, event coverage and on-location storytelling. A considered visual approach from the shoot to the finished film.", tools: ["Creative direction", "Cinematography", "Event coverage"], icon: Aperture },
  { id: "motion-graphic", title: "Motion & animation", subtitle: "Give the idea momentum.", description: "Campaigns, explainers and animated identities. Type, rhythm and imagery working together to make the message land.", tools: ["Motion graphics", "Animated campaigns", "Visual storytelling"], icon: WandSparkles },
  { id: "video-editing", title: "Editing & finishing", subtitle: "Find the story in the footage.", description: "Editing, colour and sound shaped into a cohesive piece. Master films and social cutdowns built around where the work will live.", tools: ["Video editing", "Colour treatment", "Sound design"], icon: Film },
  { id: "graphic-design", title: "Brand & design", subtitle: "Make every touchpoint connect.", description: "Visual identities and graphic systems that give a brand a recognisable voice across campaigns, content and digital experiences.", tools: ["Brand identity", "Campaign design", "Digital design"], icon: Layers },
];

export function CreativeCapabilities({ images }: { images: CapabilityImage[] }) {
  const [selected, setSelected] = useState(0);
  const discipline = disciplines[selected];
  const project = images.find((image) => image.category === discipline.id);
  const Icon = discipline.icon;

  return (
    <section id="services" className="creative-capabilities" aria-labelledby="capabilities-heading">
      <Container>
        <header className="experience-section-heading">
          <p className="portfolio-kicker">The creative toolkit</p>
          <h2 id="capabilities-heading">One creative partner.<br /><span>Many ways to make an impact.</span></h2>
        </header>
        <div className="capability-layout">
          <div className="capability-menu" role="group" aria-label="Explore creative services">
            {disciplines.map((item, index) => {
              const ItemIcon = item.icon;
              return <button key={item.id} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                <ItemIcon size={22} aria-hidden="true" /><span>{item.title}</span><ArrowUpRight size={18} aria-hidden="true" />
              </button>;
            })}
            <Link href="/#contact" className="capability-inquiry">Tell me what you have in mind <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="capability-stage" key={discipline.id}>
            <div className="capability-visual">
              <Image src={project?.image || "/images/studio/creative-rooftop.webp"} alt={project?.title || "Amr Yousry's pixel-art production studio"} fill sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
              <div className="capability-visual-overlay" />
              <Icon className="capability-symbol" size={48} strokeWidth={1} aria-hidden="true" />
              {project && <Link href={`/projects/${project.slug}`} className="capability-project">Featured project <ArrowUpRight size={14} aria-hidden="true" /><span>{project.title}</span></Link>}
            </div>
            <div className="capability-detail" aria-live="polite">
              <h3>{discipline.subtitle}</h3><p>{discipline.description}</p>
              <ul>{discipline.tools.map((tool) => <li key={tool}>{tool}</li>)}</ul>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
