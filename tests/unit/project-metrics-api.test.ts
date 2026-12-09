import { describe, it, expect, vi, beforeEach } from "vitest";
const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  connect: vi.fn(),
  aggregate: vi.fn(),
}));
vi.mock("next-auth/next", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ default: mocks.connect }));
vi.mock("@/models/Project", () => ({
  default: { aggregate: mocks.aggregate },
}));
import { GET } from "@/app/api/projects/metrics/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "1" } });
  mocks.connect.mockResolvedValue(undefined);
});
describe("Project workspace metrics", () => {
  it("rejects anonymous access before querying the database", async () => {
    mocks.session.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(mocks.aggregate).not.toHaveBeenCalled();
  });
  it("returns collection totals and last update without leaking aggregation internals", async () => {
    mocks.aggregate.mockResolvedValue([
      {
        _id: null,
        total: 27,
        published: 20,
        drafts: 7,
        featured: 3,
        lastUpdatedAt: new Date("2026-12-09T12:00:00Z"),
      },
    ]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect((await response.json()).data).toEqual({
      total: 27,
      published: 20,
      drafts: 7,
      featured: 3,
      lastUpdatedAt: "2026-12-09T12:00:00.000Z",
    });
    expect(mocks.aggregate.mock.calls[0][0]).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ $limit: expect.anything() }),
      ]),
    );
  });
  it("returns zero totals for an empty collection", async () => {
    mocks.aggregate.mockResolvedValue([]);
    expect((await (await GET()).json()).data).toEqual({
      total: 0,
      published: 0,
      drafts: 0,
      featured: 0,
      lastUpdatedAt: null,
    });
  });
  it("reports database failures instead of presenting false empty statistics", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.aggregate.mockRejectedValueOnce(new Error("Unavailable"));
    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Project statistics could not be loaded.",
    });
    spy.mockRestore();
  });
});
