import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { PixelButton } from "@/components/ui/pixel-button";
import type { Project } from "@/types/project-static";
import { ProjectCard } from "./project-card";

interface ProjectsSectionProps {
  projects: Project[];
}

export default function ProjectsSection({ projects }: ProjectsSectionProps) {
  return (
    <Section
      id="projects"
      aria-labelledby="mission-select-heading"
      tabIndex={-1}
      className="relative scroll-mt-24 border-y border-line bg-surface/90 py-14 focus:outline-none md:py-20 lg:py-20"
    >
      <Container>
        <header className="mb-7 flex items-center gap-5 md:mb-9">
          <h2
            id="mission-select-heading"
            className="font-pixel text-[clamp(1.1rem,3vw,2rem)] leading-[1.45] tracking-normal text-strong"
          >
            Mission <span className="text-accent">Select</span>
          </h2>
          <div
            aria-hidden="true"
            className="flex h-2 min-w-5 flex-1 items-center border-y border-line/80 after:h-2 after:w-2 after:bg-accent/70 after:content-['']"
          />
        </header>

        {projects.length > 0 && (
          <ul role="list" className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
            {projects.map((project) => (
              <li key={project.id} className="min-w-0">
                <ProjectCard project={project} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-7 flex justify-center md:mt-10">
          <PixelButton href="/projects" variant="outline" className="w-full py-4 text-xs tracking-wider sm:w-auto">
            View All Projects <span aria-hidden="true" className="ml-3">→</span>
          </PixelButton>
        </div>
      </Container>
    </Section>
  );
}
