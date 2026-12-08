"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatCategory } from "@/lib/projects/categories";
import type { Project } from "@/types/project-static";

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const titleId = useId();
  const [failedCover, setFailedCover] = useState("");
  const cover = project.thumbnail.trim();
  const isRemoteCover = /^https?:\/\//i.test(cover);
  const showCover = cover !== failedCover && (
    isRemoteCover || (cover.startsWith("/") && !cover.startsWith("//"))
  );
  const useDirectCover = isRemoteCover && !/^https:\/\/(res\.cloudinary\.com|images\.unsplash\.com)\//i.test(cover);
  const services = project.services.map((service) => service.trim()).filter(Boolean);
  const description = services.slice(0, 3).join(" · ") || project.summary || formatCategory(project.category);

  const surface = "relative flex h-full min-w-0 flex-col border-2 border-line bg-panel shadow-[4px_4px_0_0_var(--color-line)]";
  const content = (
    <>
      <div className="relative isolate aspect-video overflow-hidden border-b border-line bg-media-placeholder">
        {showCover ? (
          <Image
            src={cover}
            alt=""
            fill
            sizes="(min-width: 1280px) 400px, (min-width: 1024px) calc((100vw - 5rem) / 3), (min-width: 768px) calc(100vw - 2rem), (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
            className="object-cover"
            unoptimized={useDirectCover}
            onError={() => setFailedCover(cover)}
          />
        ) : (
          <span className="grid h-full place-items-center px-4 text-center font-pixel text-[10px] leading-relaxed text-text-dim">
            Cover unavailable
          </span>
        )}
        {project.slug && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 border-2 border-accent/80 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity motion-safe:duration-150"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-4 pt-5 sm:px-5 sm:pb-5">
        <h3
          id={titleId}
          className="font-modern text-lg font-bold normal-case leading-snug tracking-tight text-strong wrap-break-word group-hover:text-accent group-focus-visible:text-accent md:text-xl"
        >
          {project.title}
        </h3>
        {description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-text-dim wrap-break-word">
            {description}
          </p>
        )}
        {project.slug && (
          <div className="mt-auto pt-5">
            <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-accent">
              <span className="font-pixel text-[10px] uppercase leading-relaxed tracking-wide">
                View Project
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 font-pixel text-base leading-none motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
              >
                →
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );

  if (!project.slug) {
    return <article className={surface}>{content}</article>;
  }

  return (
    <Link
      href={`/projects/${project.slug}`}
      aria-labelledby={titleId}
      prefetch={false}
      className={`group ${surface} hover:border-accent/70 active:border-accent focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent motion-safe:transition-colors motion-safe:duration-150`}
    >
      {content}
    </Link>
  );
}
