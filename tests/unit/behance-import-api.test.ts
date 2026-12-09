import { describe, it, expect, vi, beforeEach } from "vitest";
const state = vi.hoisted(() => ({ authorized: false }));
vi.mock("next-auth/next", () => ({
  getServerSession: vi.fn(() =>
    state.authorized ? { user: { id: "1" } } : null,
  ),
}));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
import { POST } from "@/app/api/projects/import-behance/route";

beforeEach(() => {
  state.authorized = false;
});
describe("Behance analysis endpoint", () => {
  it("requires admin authentication before reading or fetching anything", async () => {
    const response = await POST(
      new Request("http://localhost/api/projects/import-behance", {
        method: "POST",
        body: "invalid",
      }),
    );
    expect(response.status).toBe(401);
  });
  it("validates requests and blocks arbitrary remote destinations", async () => {
    state.authorized = true;
    for (const body of [
      "{invalid",
      JSON.stringify({ url: "https://127.0.0.1/private" }),
      JSON.stringify({ url: 42 }),
    ]) {
      const response = await POST(
        new Request("http://localhost/api/projects/import-behance", {
          method: "POST",
          body,
        }),
      );
      expect(response.status).toBe(422);
    }
  });
  it("rejects oversized request bodies without attempting parsing", async () => {
    state.authorized = true;
    const response = await POST(
      new Request("http://localhost/api/projects/import-behance", {
        method: "POST",
        body: "x".repeat(3_500_001),
      }),
    );
    expect(response.status).toBe(413);
  });
});
