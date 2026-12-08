import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ default: vi.fn() }));
vi.mock("@/models/Project", () => ({ default: { find: vi.fn(), bulkWrite: vi.fn() } }));
vi.mock("@/lib/activity", () => ({ logActivity: vi.fn() }));

import { getServerSession } from "next-auth/next";
import dbConnect from "@/lib/db";
import Project from "@/models/Project";
import { GET, PUT } from "@/app/api/homepage/route";

const mockGetServerSession = vi.mocked(getServerSession);
const mockDbConnect = vi.mocked(dbConnect);
const mockFind = vi.mocked(Project.find);
const mockBulkWrite = vi.mocked(Project.bulkWrite);

const ID_A = "507f1f77bcf86cd799439011";
const ID_B = "507f1f77bcf86cd799439012";
const ID_C = "507f1f77bcf86cd799439013";
const ID_D = "507f1f77bcf86cd799439014";
const ID_E = "507f1f77bcf86cd799439015";

function makeDoc(id: string, overrides: Record<string, unknown> = {}) {
  return {
    _id: id,
    title: `Project ${id.slice(-2)}`,
    slug: `project-${id.slice(-2)}`,
    category: "Web",
    image: "/images/x.jpg",
    shortDescription: "A short description",
    featured: false,
    ...overrides,
  };
}

let featuredDocs: Record<string, unknown>[];
let availableDocs: Record<string, unknown>[];
let publishedDocs: Record<string, unknown>[];

function makeChain(data: unknown) {
  const chain = {
    sort: () => chain,
    lean: () => Promise.resolve(data),
  };
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } } as never);
  mockDbConnect.mockResolvedValue({} as never);
  featuredDocs = [];
  availableDocs = [];
  publishedDocs = [];

  mockFind.mockImplementation(((query: Record<string, unknown>, projection?: Record<string, unknown>) => {
    if (projection) {
      return makeChain(publishedDocs) as never;
    }
    if (query && query.featured === true) {
      return makeChain(featuredDocs) as never;
    }
    return makeChain(availableDocs) as never;
  }) as never);
});

describe("GET /api/homepage", () => {
  it("requires an authenticated admin session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(mockFind).not.toHaveBeenCalled();
  });

  it("returns ordered featured projects and available published projects", async () => {
    featuredDocs = [
      makeDoc(ID_B, { featured: true }),
      makeDoc(ID_A, { featured: true }),
    ];
    availableDocs = [makeDoc(ID_C)];

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.limit).toBe(3);
    expect(body.data.featured.map((p: { _id: string }) => p._id)).toEqual([ID_B, ID_A]);
    expect(body.data.available.map((p: { _id: string }) => p._id)).toEqual([ID_C]);
  });
});

describe("PUT /api/homepage", () => {
  it("requires an authenticated admin session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: [ID_A] }),
      }),
    );
    expect(response.status).toBe(401);
    expect(mockBulkWrite).not.toHaveBeenCalled();
  });

  it("persists the exact visible set and order with ordinal positions", async () => {
    publishedDocs = [
      makeDoc(ID_A, { featured: true }),
      makeDoc(ID_B, { featured: true }),
      makeDoc(ID_C),
      makeDoc(ID_D, { featured: true }),
    ];
    featuredDocs = [makeDoc(ID_C), makeDoc(ID_A), makeDoc(ID_B)];
    availableDocs = [makeDoc(ID_D)];

    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: [ID_C, ID_A, ID_B] }),
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.featured.map((p: { _id: string }) => p._id)).toEqual([ID_C, ID_A, ID_B]);
    expect(body.data.available.map((p: { _id: string }) => p._id)).toEqual([ID_D]);

    const writeCalls = mockBulkWrite.mock.calls[0][0] as Array<{
      updateOne: { filter: { _id: string }; update: { $set: Record<string, unknown> } };
    }>;
    expect(writeCalls).toHaveLength(4);
    expect(writeCalls[0].updateOne).toEqual({
      filter: { _id: ID_C },
      update: { $set: { featured: true, featuredOrder: 0 } },
    });
    expect(writeCalls[1].updateOne).toEqual({
      filter: { _id: ID_A },
      update: { $set: { featured: true, featuredOrder: 1 } },
    });
    expect(writeCalls[2].updateOne).toEqual({
      filter: { _id: ID_B },
      update: { $set: { featured: true, featuredOrder: 2 } },
    });
    const demote = writeCalls[3].updateOne;
    expect(demote.filter).toEqual({ _id: ID_D });
    expect(demote.update.$set).toMatchObject({ featured: false, featuredOrder: 0 });
  });

  it("rejects a payload exceeding the homepage limit", async () => {
    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: [ID_A, ID_B, ID_C, ID_D, ID_E] }),
      }),
    );
    expect(response.status).toBe(400);
    expect(mockBulkWrite).not.toHaveBeenCalled();
  });

  it("rejects duplicate ids", async () => {
    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: [ID_A, ID_A] }),
      }),
    );
    expect(response.status).toBe(400);
    expect(mockBulkWrite).not.toHaveBeenCalled();
  });

  it("rejects a malformed id", async () => {
    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: ["not-an-object-id"] }),
      }),
    );
    expect(response.status).toBe(400);
    expect(mockBulkWrite).not.toHaveBeenCalled();
  });

  it("rejects a non-array payload", async () => {
    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: "nope" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a draft or unknown project (drafts can never surface publicly)", async () => {
    publishedDocs = [makeDoc(ID_A)];
    const draftId = "507f1f77bcf86cd799439099";

    const response = await PUT(
      new Request("http://localhost/api/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectIds: [draftId] }),
      }),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toContain(draftId);
    expect(mockBulkWrite).not.toHaveBeenCalled();
  });
});