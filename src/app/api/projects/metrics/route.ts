import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";

export async function GET() {
  if (!(await getServerSession(authOptions))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await dbConnect();
    // Count across the entire collection, independent of list pagination.
    const [metrics] = await Project.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          published: {
            $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] },
          },
          drafts: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
          featured: { $sum: { $cond: [{ $eq: ["$featured", true] }, 1, 0] } },
          lastUpdatedAt: { $max: "$updatedAt" },
        },
      },
    ]);
    return NextResponse.json(
      {
        success: true,
        data: {
          total: metrics?.total ?? 0,
          published: metrics?.published ?? 0,
          drafts: metrics?.drafts ?? 0,
          featured: metrics?.featured ?? 0,
          lastUpdatedAt: metrics?.lastUpdatedAt ?? null,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "PROJECT_METRICS_ERROR",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { error: "Project statistics could not be loaded." },
      { status: 500 },
    );
  }
}
