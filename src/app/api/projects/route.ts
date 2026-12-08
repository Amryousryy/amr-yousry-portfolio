import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";
import { projectCreateSchema } from "@/lib/validation";
import { logActivity } from "@/lib/activity";
import { checkReadiness } from "@/lib/validation/project-readiness";
import { paginationSchema, getPagination } from "@/lib/pagination";
import { successResponse } from "@/lib/api-response";
import { normalizeCaseStudyMedia, normalizeProject } from "@/lib/project-utils";
import { resolveStatusMetadata } from "@/lib/status-metadata";
import { escapeRegExp } from "@/lib/regex";

const SORT_FIELDS: Record<string, 1 | -1> = {
  createdAt: -1,
  updatedAt: -1,
  title: 1,
  status: 1,
  category: 1,
  clientName: 1,
  year: 1,
  displayOrder: 1,
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const isAdmin = searchParams.get("admin") === "true";

  if (isAdmin) {
    let session = null;
    try {
      session = await getServerSession(authOptions);
    } catch (error) {
      console.error("SESSION_ERROR:", error);
    }
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    await dbConnect();
  } catch (error) {
    console.error("DB_CONNECT_ERROR:", error);
    if (isAdmin) {
      return NextResponse.json({ error: "Failed to connect to database" }, { status: 500 });
    }
    return successResponse([]);
  }

  try {
    const featured = searchParams.get("featured");
    const category = searchParams.get("category");
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const sortParam = searchParams.get("sort");
    const orderParam = searchParams.get("order");
    
    const query: Record<string, unknown> = isAdmin ? {} : { status: "published" };
    
    if (featured === "true") query.featured = true;
    if (category) query.category = category;
    if (isAdmin && status) {
      query.status = status;
    }
    if (search) {
      // Escape the user-controlled term so it can never inject regex
      // semantics (ReDoS / regex-injection defense). Each field is matched
      // against the escaped literal pattern.
      const escapedSearch = escapeRegExp(search);
      query.$or = [
        { title: { $regex: escapedSearch, $options: "i" } },
        { slug: { $regex: escapedSearch, $options: "i" } },
        { tags: { $regex: escapedSearch, $options: "i" } },
        { category: { $regex: escapedSearch, $options: "i" } },
        { clientName: { $regex: escapedSearch, $options: "i" } },
      ];
    }
    
    const parsed = paginationSchema.safeParse({
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 12,
    });
    const { page, limit } = parsed.success ? parsed.data : { page: 1, limit: 12 };
    const skip = (page - 1) * limit;

    let sort: Record<string, 1 | -1> = { displayOrder: 1, createdAt: -1 };
    if (sortParam && sortParam in SORT_FIELDS) {
      const direction = orderParam === "asc" ? 1 : -1;
      sort = { [sortParam]: direction as 1 | -1, ...(sortParam !== "createdAt" ? { createdAt: -1 } : {}) };
    }

    const [projects, total] = await Promise.all([
      Project.find(query).sort(sort).skip(skip).limit(limit).lean(),
      Project.countDocuments(query)
    ]);

    const normalized = projects.map((p) => {
      const doc = normalizeProject(p as unknown as Record<string, unknown>);
      if (!isAdmin) delete doc.deployment;
      return doc;
    }) as typeof projects;
    const pagination = getPagination(page, limit, total);
    return successResponse(normalized, pagination);
  } catch (error) {
    console.error("GET_PROJECTS_ERROR:", error);
    if (isAdmin) {
      return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
    }
    return successResponse([]);
  }
}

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

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  body.caseStudyMedia = normalizeCaseStudyMedia(body.caseStudyMedia);

  const validation = projectCreateSchema.safeParse(body);
  if (!validation.success) {
    return NextResponse.json({ error: validation.error.format() }, { status: 400 });
  }

  try {
    await dbConnect();
    const existing = await Project.findOne({ slug: validation.data.slug });
    if (existing) {
        return NextResponse.json({ error: "A project with this slug already exists" }, { status: 409 });
    }
  } catch (error) {
    console.error("DB_CONNECT_ERROR:", error);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  if (validation.data.status === "published") {
    const readiness = checkReadiness(validation.data as unknown as Record<string, unknown>);
    if (!readiness.isPublishReady) {
      return NextResponse.json({
        error: "Project is not ready for publishing",
        issues: readiness.issues.filter(i => i.severity === "blocking").map(i => i.message)
      }, { status: 422 });
    }
  }

  try {
    const statusMetadata = resolveStatusMetadata(validation.data.status, "");

    const project = await Project.create({ ...validation.data, ...statusMetadata });

    try {
      revalidatePath("/");
      revalidatePath("/projects");
      revalidatePath("/sitemap.xml");
      revalidatePath(`/projects/${project.slug}`);
    } catch (revalError) {
      console.error("REVALIDATE_ERROR:", revalError);
    }

    try {
      await logActivity({
        action: "create",
        targetType: "project",
        targetName: validation.data.title,
        adminEmail: session.user?.email || "unknown",
        metadata: { id: project._id, status: project.status }
      });
    } catch (logError) {
      console.error("LOG_ACTIVITY_ERROR:", logError);
    }

    return NextResponse.json({ data: project }, { status: 201 });
  } catch (error: unknown) {
    console.error("POST_PROJECT_ERROR:", error);
    const mongoErr = error as { code?: number; keyPattern?: Record<string, unknown> };
    if (mongoErr?.code === 11000 && mongoErr?.keyPattern?.slug) {
      return NextResponse.json({ error: "A project with this slug already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
