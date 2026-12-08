"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import { formatCategory } from "@/lib/projects/categories";
import { getProjectPreviewUrl, getProjectVideo } from "@/lib/projects/project-preview";
import { ProjectPreviewDialog } from "@/components/projects/ProjectPreviewDialog";
import { event } from "@/lib/analytics";
import { trackEvent } from "@/lib/tracker";
import type { Project } from "@/types/project-static";

type ProjectCardData = Pick<Project, "id" | "slug" | "title" | "category" | "thumbnail" | "summary"> &
  Partial<Pick<Project, "client" | "services" | "heroVideo" | "media" | "caseStudyMedia">>;

interface ProjectCardProps {
  project: ProjectCardData;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const titleId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const [failedCover, setFailedCover] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const cover = project.thumbnail.trim();
  const showCover = cover !== failedCover && (/^https?:\/\//i.test(cover) || (cover.startsWith("/") && !cover.startsWith("//")));
  const useDirectCover = /^https?:\/\//i.test(cover) && !/^https:\/\/(res\.cloudinary\.com|images\.unsplash\.com)\//i.test(cover);
  const video = getProjectVideo(project);
  const href = `/projects/${project.slug}`;
  const description = project.services?.slice(0, 3).join(" · ") || project.summary || formatCategory(project.category);

  useEffect(() => {
    if (!previewing || !cardRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setPreviewing(false);
    });
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [previewing]);

  const startPreview = () => {
    if (!video || previewFailed) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPreviewing(true);
  };

  const content = (
    <>
      <div className="mission-cover">
        {showCover ? (
          <Image src={cover} alt="" fill sizes="(min-width: 1024px) 42vw, (min-width: 768px) 50vw, 100vw"
            className="mission-cover-image" unoptimized={useDirectCover} onError={() => setFailedCover(cover)} />
        ) : <span className="mission-cover-fallback">Cover unavailable</span>}
        {previewing && video && !previewFailed && (
          <video className="mission-cover-video" src={getProjectPreviewUrl(video)} autoPlay loop muted playsInline preload="none" aria-hidden="true"
            onError={() => { setPreviewFailed(true); setPreviewing(false); }} />
        )}
        <span className="mission-selection-frame" aria-hidden="true" />
        <span className="mission-category">{formatCategory(project.category)}</span>
      </div>
      <div className="mission-card-content">
        {project.client && <p className="mission-client">{project.client}</p>}
        <h3 id={titleId}>{project.title}</h3>
        {description && <p className="mission-description">{description}</p>}
        {project.slug && <span className="mission-open">View project <ArrowUpRight size={20} aria-hidden="true" /></span>}
      </div>
    </>
  );

  return (
    <article ref={cardRef} className="mission-card" onMouseEnter={startPreview} onMouseLeave={() => setPreviewing(false)}>
      {project.slug ? (
        <Link className="mission-card-link" href={href} aria-labelledby={titleId} prefetch={false}
          onFocus={startPreview} onBlur={() => setPreviewing(false)}
          onClick={() => {
            trackEvent("project_card_click", { path: window.location.pathname, projectSlug: project.slug });
            event("portfolio_project_open", { project_slug: project.slug, project_title: project.title });
          }}>
          {content}
        </Link>
      ) : <div className="mission-card-link">{content}</div>}
      {video && (
        <button type="button" className="mission-preview-button" aria-label={`Watch preview of ${project.title}`}
          onClick={() => { setPreviewing(false); setDialogOpen(true); }}>
          <Play size={13} fill="currentColor" aria-hidden="true" /><span>Watch preview</span>
        </button>
      )}
      {dialogOpen && video && (
        <ProjectPreviewDialog title={project.title} source={video} poster={showCover ? cover : undefined} href={href} onClose={() => setDialogOpen(false)} />
      )}
    </article>
  );
}
