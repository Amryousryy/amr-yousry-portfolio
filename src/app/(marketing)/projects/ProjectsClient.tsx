"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { trackEvent } from "@/lib/tracker";
import { event } from "@/lib/analytics";
import { PROJECT_CATEGORIES } from "@/lib/projects/categories";
import { ProjectCard } from "@/components/sections/projects/project-card";
import type { Project } from "@/types/project-static";

interface ProjectsClientProps {
  projects: Project[];
}

export function ProjectsClient({ projects }: ProjectsClientProps) {
  return (
    <Suspense fallback={<ProjectsArchive projects={projects} activeFilter="all" />}>
      <ProjectsArchiveWithFilter projects={projects} />
    </Suspense>
  );
}

function ProjectsArchiveWithFilter({ projects }: ProjectsClientProps) {
  const category = useSearchParams().get("category");
  const activeFilter = PROJECT_CATEGORIES.find(({ value }) => value === category)?.value ?? "all";
  return <ProjectsArchive projects={projects} activeFilter={activeFilter} />;
}

function ProjectsArchive({ projects, activeFilter }: ProjectsClientProps & { activeFilter: string }) {
  const filteredProjects = activeFilter === "all"
    ? projects
    : projects.filter((project) => project.categories?.includes(activeFilter));

  return (
    <div className="project-archive">
      <header className="archive-heading">
        <p className="portfolio-kicker">The project archive</p>
        <h1 className="portfolio-heading">Choose your <span className="text-accent">mission.</span></h1>
        <p>Films, motion and visual identities. Explore the work, then take a closer look at the story behind it.</p>
      </header>
      <div className="archive-filters" role="group" aria-label="Filter projects by discipline">
        {PROJECT_CATEGORIES.map((category) => (
          <button key={category.value} type="button" aria-pressed={activeFilter === category.value}
            onClick={() => {
              if (category.value === activeFilter) return;
              const url = new URL(window.location.href);
              if (category.value === "all") url.searchParams.delete("category");
              else url.searchParams.set("category", category.value);
              window.history.pushState(null, "", url);
              trackEvent("category_filter_click", { path: "/projects", category: category.value });
              event("category_filter_click", { category: category.value, page: "/projects" });
            }}>
            {category.label}
          </button>
        ))}
      </div>
      <p className="archive-results" role="status">{filteredProjects.length} {filteredProjects.length === 1 ? "project" : "projects"}</p>
      {filteredProjects.length > 0 ? (
        <ul className="archive-grid">
          {filteredProjects.map((project) => <li key={project.id}><ProjectCard project={project} /></li>)}
        </ul>
      ) : <p className="archive-empty">No projects found in this category.</p>}
    </div>
  );
}
