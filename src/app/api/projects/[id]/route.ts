import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";
import { projectUpdateSchema } from "@/lib/validation";
import { deleteCloudinaryResources, collectProjectMediaUrls } from "@/lib/cloudinary";
import { logActivity } from "@/lib/activity";
import { checkReadiness } from "@/lib/validation/project-readiness";
import { normalizeCaseStudyMedia, normalizeProject } from "@/lib/project-utils";
import { resolveStatusMetadata } from "@/lib/status-metadata";
import { applyDeploymentForPublish, type DeploymentOutcome } from "@/lib/deployment/lifecycle";
import { getCanonicalProjectSlug } from "@/lib/projects/canonical-slugs";
import type { Project as ProjectType } from "@/types/project";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const isAdmin = searchParams.get("admin") === "true";

    if (isAdmin) {
      const session = await getServerSession(authOptions);
      if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    await dbConnect();
    
    let project;
    const query: Record<string, unknown> = {};
    
    if (!isAdmin) {
      query.status = "published";
    }
    
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      project = await Project.findOne({ _id: id, ...query }).lean();
    }
    
    if (!project) {
      project = await Project.findOne({ slug: id, ...query }).lean();
    }

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const data = normalizeProject(project as unknown as Record<string, unknown>);
    if (!isAdmin) delete data.deployment;
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("GET_PROJECT_ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch project" }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    body.caseStudyMedia = normalizeCaseStudyMedia(body.caseStudyMedia);

    const validation = projectUpdateSchema.safeParse(body);
    
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    await dbConnect();

    const currentProject = await Project.findById(id).lean() as unknown as ProjectType | null;
    if (!currentProject) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const currentStatus = currentProject?.status || "draft";
    const newStatus = validation.data.status || "draft";

    // The strict publish-readiness gate applies ONLY to the draft→published
    // transition. Saving an already-published project persists valid edits
    // without re-running the full gate, so routine adjustments never get
    // blocked by unrelated recommendations (Phase D: save vs publish).
    if (newStatus === "published" && currentStatus !== "published") {
      const mergedData = { ...currentProject, ...validation.data };
      const readiness = checkReadiness(mergedData as unknown as Record<string, unknown>);
      if (!readiness.isPublishReady) {
        return NextResponse.json({
          error: "Project is not ready for publishing",
          issues: readiness.issues.filter(i => i.severity === "blocking").map(i => i.message)
        }, { status: 422 });
      }
    }

    const statusMetadata = resolveStatusMetadata(newStatus, currentStatus);
    
    const existing = currentProject as unknown as Record<string, unknown> | null;
    const guardedArrayFields = new Set(["services", "detailedResults", "caseStudyMedia", "gallery", "tags", "sections", "categories"]);
    const guardedTextField = new Set(["solution", "results", "category"]);

    const bodyKeysForUpdate = new Set(Object.keys(body));
    const safeUpdate: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(validation.data)) {
      if (!bodyKeysForUpdate.has(key)) continue;
      if (key.startsWith("_") || key === "createdAt" || key === "updatedAt" || key === "__v") continue;

      if (guardedArrayFields.has(key)) {
        if (Array.isArray(value)) {
          safeUpdate[key] = value.filter((item: unknown) => {
            if (typeof item === "string") return item.trim().length > 0;
            if (item && typeof item === "object" && "src" in (item as Record<string, unknown>)) {
              return typeof (item as Record<string, unknown>).src === "string" && ((item as Record<string, unknown>).src as string).trim().length > 0;
            }
            return true;
          });
        }
      } else if (guardedTextField.has(key)) {
        if (typeof value === "string" && value.trim().length > 0) {
          safeUpdate[key] = value.trim();
        }
      } else if (key === "seo") {
        const incoming = (value && typeof value === "object") ? value as Record<string, unknown> : {};
        const existingSeo = (existing?.seo && typeof existing.seo === "object") ? existing.seo as Record<string, unknown> : {};
        safeUpdate.seo = {
          title: (typeof incoming.title === "string" && incoming.title.length > 0) ? incoming.title : (existingSeo.title || ""),
          description: (typeof incoming.description === "string" && incoming.description.length > 0) ? incoming.description : (existingSeo.description || ""),
          keywords: (Array.isArray(incoming.keywords) && incoming.keywords.length > 0) ? incoming.keywords : (Array.isArray(existingSeo.keywords) ? existingSeo.keywords : []),
        };
      } else {
        safeUpdate[key] = value;
      }
    }

    // Homepage placement is curated on the Homepage screen (drag-and-drop), so
    // the editor never sends an order number. When the editor promotes a
    // project, the server appends it to the tail of the homepage order; when it
    // demotes one, the stale order is cleared so a later re-promote starts from
    // a neutral position.
    if (safeUpdate.featured === true && !bodyKeysForUpdate.has("featuredOrder") && currentProject?.featured !== true) {
      const maxFeatured = await Project.findOne({ status: "published", featured: true })
        .sort({ featuredOrder: -1 })
        .select("featuredOrder")
        .lean();
      const maxOrder = (maxFeatured as unknown as { featuredOrder?: number } | null)?.featuredOrder ?? -1;
      safeUpdate.featuredOrder = maxOrder + 1;
    } else if (safeUpdate.featured === false && currentProject?.featured === true) {
      safeUpdate.featuredOrder = 0;
    }

    const project = await Project.findByIdAndUpdate(
      id, 
      { ...safeUpdate, ...statusMetadata }, 
      { returnDocument: "after", lean: true }
    );
    
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    try {
      revalidatePath("/");
      revalidatePath("/projects");
      revalidatePath("/sitemap.xml");
      if (validation.data.slug) revalidatePath(`/projects/${validation.data.slug}`);
      if (currentProject?.slug && currentProject.slug !== validation.data.slug) {
        revalidatePath(`/projects/${currentProject.slug}`);
      }
    } catch (revalError) {
      console.error("REVALIDATE_ERROR:", revalError);
    }

    if (newStatus === "published" && currentStatus !== "published") {
      await logActivity({
        action: "publish",
        targetType: "project",
        targetName: validation.data.title || currentProject.title || "Untitled",
        adminEmail: session.user?.email || "unknown",
        metadata: { id, status: "published" }
      });
    } else {
      await logActivity({
        action: "update",
        targetType: "project",
        targetName: validation.data.title || currentProject.title || "Untitled",
        adminEmail: session.user?.email || "unknown",
        metadata: { id, status: (project as unknown as ProjectType).status }
      });
    }

    const normalized = normalizeProject(project as unknown as Record<string, unknown>);

    let deployment: DeploymentOutcome | undefined;
    if (newStatus === "published") {
      const finalSlug = validation.data.slug
        ? getCanonicalProjectSlug(validation.data.slug)
        : getCanonicalProjectSlug(currentProject.slug);
      deployment = await applyDeploymentForPublish(id, {
        slug: finalSlug,
        deployment: (project as unknown as ProjectType).deployment ?? null,
      });
    } else if ((project as unknown as ProjectType).deployment) {
      await Project.updateOne({ _id: id }, { $set: { deployment: { state: "not_required" } } });
      deployment = { state: "not_required" };
    }

    if (deployment) {
      (normalized as unknown as { deployment?: DeploymentOutcome }).deployment = deployment;
    }

    return NextResponse.json({ data: normalized });
  } catch (error: unknown) {
    const mongoErr = error as { code?: number; keyPattern?: Record<string, unknown> };
    if (mongoErr?.code === 11000 && mongoErr?.keyPattern?.slug) {
      return NextResponse.json({ error: "A project with this slug already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await dbConnect();
    
    const project = await Project.findById(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const urlsToDelete = collectProjectMediaUrls({
      image: project.image,
      video: project.video,
      gallery: project.gallery,
      sections: project.sections,
      caseStudyMedia: project.caseStudyMedia,
    });

    await deleteCloudinaryResources(urlsToDelete);

    const projectTitle = project.title;
    const deletedSlug = project.slug;

    await Project.findByIdAndDelete(id);

    try {
      revalidatePath("/");
      revalidatePath("/projects");
      revalidatePath("/sitemap.xml");
      if (deletedSlug) revalidatePath(`/projects/${deletedSlug}`);
    } catch (revalError) {
      console.error("REVALIDATE_ERROR:", revalError);
    }

    await logActivity({
      action: "delete",
      targetType: "project",
      targetName: projectTitle,
      adminEmail: session.user?.email || "unknown",
      metadata: { id }
    });
    
    return NextResponse.json({ message: "Project and associated assets deleted successfully" });
  } catch (error) {
    console.error("DELETE_PROJECT_ERROR:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
