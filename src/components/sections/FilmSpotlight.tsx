"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ProjectPreviewDialog } from "@/components/projects/ProjectPreviewDialog";

export interface SpotlightFilm { title: string; image: string; slug: string; source?: string; category: string; }

export function FilmSpotlight({ film }: { film: SpotlightFilm }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="film-spotlight" aria-labelledby="spotlight-heading">
      <div className="spotlight-image"><Image src={film.image} alt="" fill sizes="100vw" className="object-cover" /></div>
      <div className="spotlight-shade" />
      <Container className="spotlight-content">
        <div className="spotlight-top"><p className="portfolio-kicker">Inside the frame</p><span>{film.category}</span></div>
        <div className="spotlight-bottom">
          <div><h2 id="spotlight-heading">Made to be<br /><em>felt.</em></h2><p>{film.title}</p></div>
          {film.source
            ? <button type="button" className="spotlight-play" onClick={() => setOpen(true)} aria-label={`Watch ${film.title}`}><Play size={22} fill="currentColor" aria-hidden="true" /><span>Watch the film</span></button>
            : <Link href={`/projects/${film.slug}`} className="spotlight-play"><ArrowUpRight size={24} aria-hidden="true" /><span>Explore project</span></Link>}
        </div>
        <Link href={`/projects/${film.slug}`} className="spotlight-case-study">The story behind the project <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </Container>
      {open && film.source && <ProjectPreviewDialog title={film.title} source={film.source} poster={film.image} href={`/projects/${film.slug}`} onClose={() => setOpen(false)} />}
    </section>
  );
}
