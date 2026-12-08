import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";
import { logActivity } from "@/lib/activity";
import { requiresRebuild, startBulkDeployment } from "@/lib/deployment/lifecycle";
import { getCanonicalProjectPath } from "@/lib/projects/canonical-slugs";
import { resolveStatusMetadata } from "@/lib/status-metadata";
import { checkReadiness } from "@/lib/validation/project-readiness";
import type { Project as ProjectType } from "@/types";

export async function POST(req: Request) {
  let session = null;
  try {
    session = await getServerSession(authOptions);
  } catch (error) {
    console.error("SESSION_ERROR:", error);
  }

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: { action?: unknown; ids?: unknown } | null = await req.json().catch(() => null);
  const action = body?.action;
  if (action !== "delete" && action !== "publish" && action !== "unpublish") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }
  if (!Array.isArray(body?.ids) || body.ids.length === 0 || body.ids.length > 50 ||
      !body.ids.every((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))) {
    return NextResponse.json({ error: "Select between 1 and 50 valid project IDs" }, { status: 400 });
  }
  const ids = [...new Set(body.ids.map((id: string) => id.toLowerCase()))];

  const failures: { id: string; reasons: string[] }[] = [];
  const changedPaths = new Set<string>();
  const needsDeployment: string[] = [];

  try {
    await dbConnect();
    const docs = await Project.find({ _id: { $in: ids } }).lean();
    const projects = new Map(docs.map((doc) => [String(doc._id), doc]));

    for (const id of ids) {
      const project = projects.get(id);
      if (!project) {
        failures.push({ id, reasons: ["Project not found"] });
        continue;
      }
      try {
        const status = action === "publish" ? "published" : "draft";
        if (action !== "delete" && project.status === status) continue;
        if (action === "publish") {
          const readiness = checkReadiness(project as unknown as Record<string, unknown>);
          if (!readiness.isPublishReady) {
            failures.push({ id, reasons: readiness.issues.filter((issue) => issue.severity === "blocking").map((issue) => issue.message) });
            continue;
          }
        }

        const filter = { _id: id, updatedAt: project.updatedAt ?? null };
        const changed = action === "delete"
          ? (await Project.deleteOne(filter)).deletedCount
          : (await Project.updateOne(filter, { $set: {
            status,
            ...resolveStatusMetadata(status, project.status),
            ...(action === "unpublish" ? { deployment: { state: "not_required" } } : {}),
          } })).matchedCount;
        if (!changed) {
          failures.push({ id, reasons: ["Project changed. Refresh and retry."] });
          continue;
        }

        changedPaths.add(getCanonicalProjectPath(project.slug));
        if (action === "publish" && requiresRebuild({
          slug: project.slug,
          deployment: (project as unknown as ProjectType).deployment,
        })) {
          needsDeployment.push(id);
        }
      } catch (error) {
        console.error("BULK_PROJECT_ERROR:", error);
        failures.push({ id, reasons: ["Could not update this project"] });
      }
    }
  } catch (error) {
    console.error("BULK_ACTION_ERROR:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }

  if (changedPaths.size > 0) {
    try {
      for (const path of ["/", "/projects", "/sitemap.xml", ...changedPaths]) revalidatePath(path);
    } catch (error) {
      console.error("REVALIDATE_ERROR:", error);
    }
  }

  let deployment;
  if (needsDeployment.length > 0) {
    try {
      deployment = await startBulkDeployment(needsDeployment);
    } catch (error) {
      console.error("BULK_DEPLOYMENT_ERROR:", error);
      deployment = { state: "failed", error: "Projects were saved, but deployment status could not be saved" };
    }
  }

  const failCount = failures.length;
  const successCount = ids.length - failCount;
  try {
    await logActivity({
      action: action === "delete" ? "delete" : action === "publish" ? "publish" : "update",
      targetType: "project",
      targetName: `Bulk ${action}: ${successCount} items`,
      adminEmail: session.user?.email || "unknown",
      metadata: { ids, successCount, failCount },
    });
  } catch (error) {
    console.error("LOG_ACTIVITY_ERROR:", error);
  }

  return NextResponse.json({
    success: true,
    data: { successCount, failCount, failedIds: failures.map(({ id }) => id), failures, deployment },
  });
}
