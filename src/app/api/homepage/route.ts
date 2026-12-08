import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";
import { logActivity } from "@/lib/activity";
import {
  HOMEPAGE_FEATURED_LIMIT,
  validateHomepagePayload,
  buildHomepageUpdates,
} from "@/lib/homepage-curation";
import type { HomepageProject } from "@/types/homepage";

function toHomepageProject(doc: Record<string, unknown>): HomepageProject {
  return {
    _id: String(doc._id),
    title: typeof doc.title === "string" ? doc.title : "Untitled",
    slug: typeof doc.slug === "string" ? doc.slug : "",
    category: typeof doc.category === "string" ? doc.category : "",
    image: typeof doc.image === "string" ? doc.image : "",
    shortDescription:
      typeof doc.shortDescription === "string" ? doc.shortDescription : "",
  };
}

async function fetchHomepageState() {
  const featuredDocs = await Project.find({ status: "published", featured: true })
    .sort({ featuredOrder: 1, createdAt: -1 })
    .lean();
  const availableDocs = await Project.find({ status: "published", featured: { $ne: true } })
    .sort({ createdAt: -1 })
    .lean();

  return {
    limit: HOMEPAGE_FEATURED_LIMIT,
    featured: (featuredDocs as unknown as Record<string, unknown>[]).map(toHomepageProject),
    available: (availableDocs as unknown as Record<string, unknown>[]).map(toHomepageProject),
  };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await dbConnect();
    const data = await fetchHomepageState();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("GET_HOMEPAGE_ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch homepage" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const validated = validateHomepagePayload(body?.projectIds);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  try {
    await dbConnect();

    const publishedDocs = (await Project.find(
      { status: "published" },
      "_id title slug category image shortDescription featured featuredOrder",
    ).lean()) as unknown as Record<string, unknown>[];

    const built = buildHomepageUpdates(
      validated.ids,
      publishedDocs.map((doc) => ({ _id: doc._id, featured: Boolean(doc.featured) })),
    );
    if (!built.ok) {
      return NextResponse.json({ error: built.error }, { status: 400 });
    }

    if (built.operations.length > 0) {
      await Project.bulkWrite(built.operations);
    }

    try {
      revalidatePath("/");
      revalidatePath("/projects");
    } catch (revalError) {
      console.error("REVALIDATE_ERROR:", revalError);
    }

    try {
      await logActivity({
        action: "update",
        targetType: "homepage",
        targetName: "Homepage projects",
        adminEmail: session.user?.email || "unknown",
        metadata: { count: validated.ids.length },
      });
    } catch (logError) {
      console.error("LOG_ACTIVITY_ERROR:", logError);
    }

    const data = await fetchHomepageState();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("SAVE_HOMEPAGE_ERROR:", error);
    return NextResponse.json({ error: "Failed to save homepage" }, { status: 500 });
  }
}