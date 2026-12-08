"use client";

import { useEffect, useRef, useState } from "react";
import { X, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { getPlayableVideoSources } from "@/lib/media/config";

interface ProjectPreviewDialogProps {
  title: string;
  source: string;
  poster?: string;
  href: string;
  onClose: () => void;
}

export function ProjectPreviewDialog({ title, source, poster, href, onClose }: ProjectPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.querySelector("video")?.pause();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <dialog ref={dialogRef} className="project-preview-dialog" aria-label={`Preview: ${title}`} onClose={onClose}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}>
      <div className="project-preview-window">
        <header>
          <span className="portfolio-kicker">Screening room</span>
          <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close project preview"><X size={21} /></button>
        </header>
        {failed ? (
          <div className="project-preview-error">
            <p>This video could not be loaded.</p>
            <a href={source} target="_blank" rel="noopener noreferrer">Open the video directly <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        ) : (
          <video poster={poster} controls autoPlay muted playsInline preload="metadata" onError={() => setFailed(true)}>
            {getPlayableVideoSources(source).map((url) => <source key={url} src={url} />)}
            <a href={source}>Open the video</a>
          </video>
        )}
        <footer>
          <p>{title}</p>
          <Link href={href} onClick={onClose}>View project <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </footer>
      </div>
    </dialog>
  );
}
