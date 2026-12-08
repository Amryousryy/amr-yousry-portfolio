import type { Metadata } from "next";
import { showreelConfig } from "@/data/showreel";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { PixelButton } from "@/components/ui/pixel-button";
import Image from "next/image";
import Link from "next/link";
import ShowreelTracker from "@/components/analytics/ShowreelTracker";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Showreel",
  alternates: {
    canonical: "https://amryousry.com/showreel",
  },
  description:
    "A curated selection of cinematic video work and creative direction. New showreel in progress — browse project case studies in the meantime.",
  openGraph: {
    title: "Showreel | Amr Yousry",
    description:
      "A curated selection of cinematic video work and creative direction. New showreel in progress — browse project case studies in the meantime.",
    url: "https://amryousry.com/showreel",
    siteName: "Amr Yousry Portfolio",
    images: [
      {
        url: "/images/meta/og-preview-v6.jpg",
        width: 1200,
        height: 630,
        alt: "Showreel | Amr Yousry",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Showreel | Amr Yousry",
    description:
      "A curated selection of cinematic video work and creative direction. New showreel in progress — browse project case studies in the meantime.",
    images: ["/images/meta/og-preview-v6.jpg"],
  },
};

export default function ShowreelPage() {
  const isYouTube = showreelConfig.type === "youtube";
  const isVimeo = showreelConfig.type === "vimeo";
  const isLocal = showreelConfig.type === "local";
  const isVideo = isLocal || isYouTube || isVimeo;

  return (
    <>
      <ShowreelTracker />
      <Section className="showreel-page bg-background overflow-hidden">
      <Container>
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="mb-10 md:mb-12 text-center">
            <span className="font-pixel text-accent text-[10px] tracking-[0.3em] uppercase block mb-4">
              Showreel
            </span>
            <h1 className="portfolio-heading mb-6 break-words text-strong">
              {showreelConfig.title}
            </h1>
            {showreelConfig.description && (
              <p className="font-modern text-text-dim text-sm sm:text-base md:text-lg max-w-2xl mx-auto leading-relaxed px-2">
                {showreelConfig.description}
              </p>
            )}
          </div>

          {/* Video Player */}
          <div className={`showreel-player relative ${isVideo || showreelConfig.thumbnail ? "aspect-video" : "showreel-placeholder"} bg-media-placeholder border-2 border-line overflow-hidden mb-8 md:mb-10`}>
            {isYouTube && (
              <iframe
                src={showreelConfig.src.replace("watch?v=", "embed/")}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={showreelConfig.title}
              />
            )}

            {isVimeo && (
              <iframe
                src={showreelConfig.src.replace("vimeo.com", "player.vimeo.com/video")}
                className="w-full h-full"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                title={showreelConfig.title}
              />
            )}

            {isLocal && (
              <video
                src={showreelConfig.src}
                controls
                playsInline
                className="w-full h-full object-contain"
                poster={showreelConfig.thumbnail}
              >
                Your browser does not support video playback.
              </video>
            )}

            {!isVideo && showreelConfig.thumbnail && (
              <Image
                src={showreelConfig.thumbnail}
                alt={showreelConfig.title}
                fill
                className="object-cover"
              />
            )}

            {!isVideo && !showreelConfig.thumbnail && (
              <div className="showreel-placeholder-content">
                <p className="font-modern text-text-dim text-sm text-center max-w-md leading-relaxed">
                  Showreel is being curated. For selected work, explore the projects archive.
                </p>
                <Link href="/projects" className="font-pixel text-accent text-[10px] tracking-widest uppercase border-2 border-accent px-6 py-3 hover:bg-accent hover:text-on-accent transition-colors">
                  Browse Projects
                </Link>
              </div>
            )}
          </div>

          {/* Duration + Back CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-6">
            {showreelConfig.duration && (
              <span className="font-pixel text-text-dim text-[10px] tracking-widest">
                Duration: {showreelConfig.duration}
              </span>
            )}
            <PixelButton
              variant="outline"
              href="/"
              className="w-full sm:w-auto px-8 py-4 text-xs tracking-widest"
            >
              Back to Home
            </PixelButton>
          </div>
        </div>
      </Container>
    </Section>
    </>
  );
}
