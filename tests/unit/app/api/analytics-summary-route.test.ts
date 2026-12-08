import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ default: vi.fn() }));
vi.mock("@/models/Analytics", () => ({
  default: {
    countDocuments: vi.fn(),
    distinct: vi.fn(),
    aggregate: vi.fn(),
    find: vi.fn(),
  },
}));

import { getServerSession } from "next-auth/next";
import dbConnect from "@/lib/db";
import Analytics from "@/models/Analytics";
import { GET } from "@/app/api/analytics/summary/route";

const mockGetServerSession = vi.mocked(getServerSession);
const mockDbConnect = vi.mocked(dbConnect);
const mockCountDocuments = vi.mocked(Analytics.countDocuments);
const mockDistinct = vi.mocked(Analytics.distinct);
const mockAggregate = vi.mocked(Analytics.aggregate);
const mockFind = vi.mocked(Analytics.find);

function mockFindChain(result: unknown) {
  const chain = {
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(result),
  };
  mockFind.mockReturnValue(chain as never);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/analytics/summary — auth consistency and error honesty", () => {
  it("returns 401 for unauthenticated requests", async () => {
    mockGetServerSession.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/analytics/summary"));

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe("Unauthorized");
  });

  it("returns 500 (not a zeroed 200 dataset) when the DB connection fails", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockRejectedValue(new Error("connection refused"));

    const response = await GET(new Request("http://localhost/api/analytics/summary"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.overview).toBeUndefined();
    expect(body.error).toBe("Internal Server Error");
  });

  it("returns 500 when a query fails after a healthy connection", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockResolvedValue({} as never);
    mockCountDocuments.mockResolvedValue(0);
    mockDistinct.mockResolvedValue([]);
    mockAggregate.mockResolvedValue([]);
    mockFindChain([]);

    // Fail only the uniqueVisitors distinct query (used with match stage).
    mockDistinct.mockRejectedValueOnce(new Error("aggregation boom"));

    const response = await GET(new Request("http://localhost/api/analytics/summary?range=7d"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.overview).toBeUndefined();
  });

  it("preserves the success shape for a legitimate empty dataset", async () => {
    mockGetServerSession.mockResolvedValue({ user: { email: "admin@example.com" } });
    mockDbConnect.mockResolvedValue({} as never);
    mockCountDocuments.mockResolvedValue(0);
    mockDistinct.mockResolvedValue([]);
    mockAggregate.mockResolvedValue([]);
    mockFindChain([]);

    const response = await GET(new Request("http://localhost/api/analytics/summary?range=7d"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.overview.totalVisits).toBe(0);
    expect(body.overview.uniqueVisitors).toBe(0);
    expect(body.trend).toEqual([]);
    expect(body.topPages).toEqual([]);
    expect(body.recentEvents).toEqual([]);
  });
});