import type { Metadata } from "next";
import dynamic from "next/dynamic";
import HeroSection from "@/components/sections/hero";
import BrandMarquee from "@/components/ui/BrandMarquee";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { PixelSectionDivider } from "@/components/ui/PixelSectionDivider";
import { SectionNavigator } from "@/components/layout/SectionNavigator";
import { WorkflowSection } from "@/components/sections/WorkflowSection";
import { CreativeCapabilities } from "@/components/sections/CreativeCapabilities";
import { FilmSpotlight } from "@/components/sections/FilmSpotlight";
import { getProjectVideo } from "@/lib/projects/project-preview";
import { getFeaturedProjects, getPublicProjects } from "@/lib/projects/public-projects";
import { getPublishedHeroContent } from "@/lib/public-homepage-content";
import { getPublishedAboutContent } from "@/lib/public-homepage-content";
import { getPublishedContactContent } from "@/lib/public-contact-content";

const ProjectsSection = dynamic(() => import("@/components/sections/projects"));
const AboutSection = dynamic(() => import("@/components/sections/about"));
const ContactSection = dynamic(() => import("@/components/sections/contact"));

export const metadata: Metadata = {
  alternates: {
    canonical: "https://amryousry.com",
  },
};

export const revalidate = 60;

export default async function Home() {
  const [featuredProjects, heroContent, aboutContent, contactData, allProjects] = await Promise.all([
    getFeaturedProjects(3),
    getPublishedHeroContent(),
    getPublishedAboutContent(),
    getPublishedContactContent(),
    getPublicProjects(),
  ]);
  const spotlight = allProjects.find((project) => !project.featured && getProjectVideo(project)) || featuredProjects[0];
  const capabilityImages = allProjects.flatMap((project) => project.categories.map((category) => ({ category, image: project.thumbnail, title: project.title, slug: project.slug })));

  return (
    <div className="portfolio-home portfolio-evolution">
    <ScrollReveal>
      <HeroSection content={heroContent} />
      <PixelSectionDivider />
      <BrandMarquee />
      <ProjectsSection projects={featuredProjects} />
      <CreativeCapabilities images={capabilityImages} />
      {spotlight && <FilmSpotlight film={{ title: spotlight.title, image: spotlight.bannerImage || spotlight.thumbnail, slug: spotlight.slug, source: getProjectVideo(spotlight), category: spotlight.category }} />}
      <div data-reveal><AboutSection aboutData={aboutContent} /></div>
      <WorkflowSection />
      <div data-reveal><ContactSection contactData={contactData} /></div>
    </ScrollReveal>
    <SectionNavigator />
    </div>
  );
}
