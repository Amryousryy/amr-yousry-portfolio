"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicAboutContent } from "@/lib/about-content-normalizer";

export default function ProfileDetails({ content }: { content: PublicAboutContent }) {
  const [view, setView] = useState<"overview" | "skills">("overview");
  const skills = [...new Set(content.skillClusters.flatMap((cluster) => cluster.skills))];

  return (
    <div className="player-dossier">
      <div className="player-identity">
        <h3>Amr <span>Yousry</span></h3>
        <p className="player-role">{content.heading.replace(/\n/g, " ").replace(/\.$/, "")}</p>
      </div>
      <dl className="player-facts">
        {content.stats.map((stat) => (
          <div key={stat.label}><dt>{stat.label === "LEVEL" ? "Experience" : stat.label === "CLASS" ? "Specialty" : stat.label === "STYLE" ? "Focus" : stat.label}</dt><dd>{stat.value}</dd></div>
        ))}
      </dl>
      <div className="player-menu" role="group" aria-label="Profile information">
        <button type="button" aria-pressed={view === "overview"} aria-controls="player-details" onClick={() => setView("overview")}>Overview</button>
        <button type="button" aria-pressed={view === "skills"} aria-controls="player-details" onClick={() => setView("skills")}>Skills & tools</button>
      </div>
      <div id="player-details" className="player-details">
        {view === "overview" ? (
          <div className="player-biography">{content.story.slice(0, 2).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
        ) : (
          <div className="player-inventory">
            <ul aria-label="Creative tools">{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
            {content.industries.length > 0 && <div className="player-industries"><h4>Industry experience</h4><p>{content.industries.join(" · ")}</p></div>}
          </div>
        )}
      </div>
      <Link href={content.ctaLink} className="player-contact">{content.ctaLabel}</Link>
    </div>
  );
}
