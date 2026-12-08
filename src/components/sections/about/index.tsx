import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { aboutContent as staticAboutContent } from "@/content/about";
import { normalizeAboutContent, type PublicAboutContent } from "@/lib/about-content-normalizer";
import AboutLeft from "./about-left";
import CharacterSelector from "./CharacterSelector";

export default function AboutSection({ aboutData }: { aboutData?: PublicAboutContent }) {
  const content = normalizeAboutContent(aboutData, staticAboutContent);
  return (
    <section id="about" className="creator-profile" aria-label="Meet Amr Yousry">
      <Container>
        <div className="creator-layout">
          <div className="creator-portrait">
            <div className="creator-portrait-header"><span className="portfolio-kicker">Behind the work</span><span>Amr Yousry</span></div>
            <CharacterSelector />
          </div>
          <div className="creator-story"><AboutLeft content={content} />
            <dl className="creator-facts">{content.stats.map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>
          </div>
        </div>
        <div className="creator-toolkit">
          <div><p className="portfolio-kicker">Creative loadout</p><p>The tools behind the craft.</p></div>
          <ul>{content.skillClusters.flatMap((cluster) => cluster.skills).map((skill) => <li key={skill}>{skill}</li>)}</ul>
          <Link href="/#contact" aria-label="Discuss a project with Amr"><ArrowUpRight size={24} aria-hidden="true" /></Link>
        </div>
        {content.industries.length > 0 && <div className="creator-sectors"><p className="portfolio-kicker">Experience across industries</p><p>{content.industries.join(" / ")}</p></div>}
      </Container>
    </section>
  );
}
