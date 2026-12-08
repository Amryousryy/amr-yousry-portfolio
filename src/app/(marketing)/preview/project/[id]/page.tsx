import type { Metadata } from "next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { getPublicProjectForPreview } from "@/lib/projects/public-projects";
import { getRelatedProjectItems } from "@/lib/projects/case-study";
import { ProjectCaseStudy } from "@/components/public/ProjectCaseStudy";
import { PreviewBanner } from "@/components/admin/PreviewBanner";

/**
 * Authorized draft preview for a project.
 *
 * The preview RENDERS THE EXACT PUBLIC CASE-STUDY COMPONENT (`ProjectCaseStudy`),
 * so an admin sees byte-for-byte what a visitor will see after publishing —
 * including the related grid, hero, and hero media. Guards:
 *
 *   1. Session gate — anonymous visitors are redirected to /login. The live
 *      /projects/[slug] route has `dynamicParams = false` and only ever serves
 *      published slugs, so drafts can NEVER surface on the public site; this
 *      route is the ONLY place a draft gets rendered, and only for a session.
 *   2. `dynamic = "force-dynamic"` keeps the response session-dependent (a
 *      draft HTML must never be cached and served to a later visitor).
 *   3. `trackView={false}` prevents an admin preview from inflating the
 *      project's public detail-view counter.
 *
 * `getPublicProjectForPreview` applies the SAME `toPublicProject` mapping used
 * by the live page, so the preview content is identical to production.
 */

export const metadata: Metadata = {
  title: "Project Preview",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface ProjectPreviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectPreviewPage({ params }: ProjectPreviewPageProps) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const project = await getPublicProjectForPreview(id);
  if (!project) {
    notFound();
  }

  const relatedProjects = await getRelatedProjectItems(project);

  return (
    <>
      <PreviewBanner message="Preview Mode - Project Draft" />
      <ProjectCaseStudy project={project} relatedProjects={relatedProjects} trackView={false} />
    </>
  );
}