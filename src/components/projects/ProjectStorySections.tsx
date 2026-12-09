"use client";
import { useState } from "react";
import type { Project } from "@/types/project-static";
import { getEmbeddableVideoUrl } from "@/lib/media/config";

function StoryImage({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <p className="py-8 text-sm text-foreground/60">
        This image is currently unavailable.
      </p>
    );
  // Natural image dimensions preserve long Behance boards without cropping or stretching.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="block w-full h-auto"
      onError={() => setFailed(true)}
    />
  );
}

function StoryVideo({ url, title }: { url: string; title: string }) {
  const candidate = getEmbeddableVideoUrl(url);
  let embed: string | null = null;
  try {
    const u = new URL(candidate || "");
    if (
      (u.hostname === "www.youtube.com" &&
        /^\/embed\/[\w-]+$/.test(u.pathname)) ||
      (u.hostname === "player.vimeo.com" && /^\/video\/\d+$/.test(u.pathname))
    )
      embed = u.href;
  } catch {
    /* Direct video below. */
  }
  return embed ? (
    <iframe
      src={embed}
      title={title}
      loading="lazy"
      allow="fullscreen; picture-in-picture"
      allowFullScreen
      className="aspect-video w-full border-0"
    />
  ) : (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      className="w-full h-auto"
    />
  );
}

export default function ProjectStorySections({
  sections,
  title,
}: {
  sections: NonNullable<Project["sections"]>;
  title: string;
}) {
  return (
    <div
      className="mt-16 md:mt-24 space-y-6"
      data-testid="project-story-sections"
    >
      {sections.map((section, i) => (
        <section key={`${section.id}-${i}`} className="space-y-4">
          {section.title && (
            <h2 className="font-modern text-xl sm:text-2xl font-semibold text-foreground">
              {section.title}
            </h2>
          )}
          {section.content && (
            <p className="font-modern whitespace-pre-wrap text-base md:text-lg leading-relaxed text-foreground/80">
              {section.content}
            </p>
          )}
          {section.media.map(
            (media, j) =>
              /^https?:\/\//.test(media.url) && (
                <div key={`${j}-${media.url}`}>
                  {media.type === "image" ? (
                    <StoryImage
                      url={media.url}
                      alt={`${section.title || title} — image ${j + 1}`}
                    />
                  ) : (
                    <StoryVideo
                      url={media.url}
                      title={`${section.title || title} — video ${j + 1}`}
                    />
                  )}
                </div>
              ),
          )}
        </section>
      ))}
    </div>
  );
}
