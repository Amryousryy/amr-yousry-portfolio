import { beforeEach, describe, expect, it, vi } from "vitest";

const { find, updateOne, deleteOne, startBulkDeployment, revalidatePath } = vi.hoisted(() => ({
  find: vi.fn(),
  updateOne: vi.fn(),
  deleteOne: vi.fn(),
  startBulkDeployment: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ default: vi.fn() }));
vi.mock("@/lib/activity", () => ({ logActivity: vi.fn() }));
vi.mock("@/models/Project", () => ({ default: { find, updateOne, deleteOne } }));
vi.mock("@/lib/deployment/lifecycle", () => ({ requiresRebuild: () => true, startBulkDeployment }));

import { getServerSession } from "next-auth/next";
import { POST } from "@/app/api/projects/bulk/route";

const one = "507f1f77bcf86cd799439011";
const two = "507f1f77bcf86cd799439012";
const three = "507f1f77bcf86cd799439013";
const updatedAt = new Date("2026-12-01T12:00:00Z");

function draft(_id: string, slug: string) {
  return {
    _id, slug, updatedAt, status: "draft", title: "A published work",
    shortDescription: "A short description", category: "Filmmaking",
    categories: ["filmmaking"], image: "/images/cover.jpg",
  };
}

function request(body: unknown) {
  return new Request("http://localhost/api/projects/bulk", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getServerSession).mockResolvedValue({ user: { email: "admin@example.com" } });
  updateOne.mockResolvedValue({ matchedCount: 1 });
  startBulkDeployment.mockResolvedValue({ state: "deploying" });
});

describe("bulk project changes", () => {
  it("does not write or build for anonymous and invalid requests", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce(null);
    expect((await POST(request({ action: "publish", ids: [one] }))).status).toBe(401);
    expect((await POST(request({ action: "publish", ids: ["bad-id"] }))).status).toBe(400);
    expect(find).not.toHaveBeenCalled();
    expect(startBulkDeployment).not.toHaveBeenCalled();
  });

  it("blocks an incomplete project and shares one deployment across ready projects", async () => {
    find.mockReturnValue({ lean: async () => [
      draft(one, "first"), { ...draft(two, "incomplete"), image: "" }, draft(three, "third"),
    ] });
    const result = await POST(request({ action: "publish", ids: [one, two, three] }));

    expect(result.status).toBe(200);
    expect((await result.json()).data).toMatchObject({
      successCount: 2, failCount: 1, failedIds: [two],
      failures: [{ id: two, reasons: ["Cover image / thumbnail is required"] }],
      deployment: { state: "deploying" },
    });
    expect(updateOne).toHaveBeenCalledTimes(2);
    expect(startBulkDeployment).toHaveBeenCalledExactlyOnceWith([one, three]);
    expect(revalidatePath).toHaveBeenCalledWith("/projects/first");
    expect(revalidatePath).toHaveBeenCalledWith("/projects/third");
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    expect(revalidatePath).not.toHaveBeenCalledWith("/projects/incomplete");
  });

  it("reports a concurrent edit without triggering deployment", async () => {
    find.mockReturnValue({ lean: async () => [draft(one, "first")] });
    updateOne.mockResolvedValue({ matchedCount: 0 });
    const response = await POST(request({ action: "publish", ids: [one] }));
    expect((await response.json()).data.failedIds).toEqual([one]);
    expect(updateOne).toHaveBeenCalledWith({ _id: one, updatedAt }, expect.anything());
    expect(startBulkDeployment).not.toHaveBeenCalled();
  });

  it("resets deployment and invalidates the canonical detail URL on unpublish", async () => {
    find.mockReturnValue({ lean: async () => [{ ...draft(one, "al-ghazal-exhibition"), status: "published" }] });
    const response = await POST(request({ action: "unpublish", ids: [one] }));
    expect((await response.json()).data.successCount).toBe(1);
    expect(updateOne).toHaveBeenCalledWith({ _id: one, updatedAt }, { $set: expect.objectContaining({
      status: "draft", deployment: { state: "not_required" },
    }) });
    expect(revalidatePath).toHaveBeenCalledWith("/projects/al-ghazal-egc");
  });
});
