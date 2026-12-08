import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ default: vi.fn() }));
vi.mock("@/models/ActivityLog", () => ({ default: { find: vi.fn(), countDocuments: vi.fn() } }));

import { getServerSession } from "next-auth/next";
import dbConnect from "@/lib/db";
import ActivityLog from "@/models/ActivityLog";
import { GET } from "@/app/api/activity/route";

const mockGetServerSession = vi.mocked(getServerSession);
const mockDbConnect = vi.mocked(dbConnect);
const mockActivityFind = vi.mocked(ActivityLog.find);
const mockCountDocuments = vi.mocked(ActivityLog.countDocuments);

function mockFindChain(result: unknown) {
  const chain = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(result),
  };
  mockActivityFind.mockReturnValue(chain as never);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/activity — auth consistency and error honesty", () => {
  it("returns 401 for unauthenticated requests", async () => {
    mockGetServerSession.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/activity"));

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe("Unauthorized");
  });

  it("returns 500 (not empty success) when the DB connection fails", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockRejectedValue(new Error("connection refused"));

    const response = await GET(new Request("http://localhost/api/activity"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.success).toBeUndefined();
    expect(body.error).toBe("Internal Server Error");
  });

  it("returns 500 (not empty success) when the query fails after a healthy connection", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockResolvedValue({} as never);
    mockFindChain([]);
    mockCountDocuments.mockRejectedValue(new Error("query boom"));

    const response = await GET(new Request("http://localhost/api/activity"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.success).toBeUndefined();
  });

  it("preserves the success envelope for a legitimate empty dataset", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockResolvedValue({} as never);
    mockFindChain([]);
    mockCountDocuments.mockResolvedValue(0);

    const response = await GET(new Request("http://localhost/api/activity"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });
});