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
      className="mission-section relative scroll-mt-24 focus:outline-none"
    >
      <Container>
        <header className="mission-section-heading">
          <div>
          <p className="portfolio-kicker">Selected work</p>
          <h2
            id="mission-select-heading"
            className="portfolio-heading"
          >
            Mission <span className="text-accent">Select</span>
          </h2>
          </div>
          <p>Stories in motion.<br />Ideas brought to life.</p>
        </header>

        {projects.length > 0 && (
          <ul role="list" className="mission-grid">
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
