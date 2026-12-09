import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const connect = vi.hoisted(() => vi.fn());
vi.mock("mongoose", () => ({ default: { connect } }));
beforeEach(() => {
  vi.resetModules();
  connect.mockReset();
  delete globalThis.mongoose;
});
afterEach(() => {
  vi.unstubAllEnvs();
  delete globalThis.mongoose;
});

describe("MongoDB connection", () => {
  it("passes SRV/TXT resolution and existing options to the driver unchanged", async () => {
    const uri =
      "mongodb+srv://example.invalid/test?retryWrites=true&w=majority";
    vi.stubEnv("MONGODB_URI", uri);
    vi.stubEnv("NODE_ENV", "development");
    const connection = { ready: true };
    connect.mockResolvedValue(connection);
    const { default: dbConnect } = await import("@/lib/db");
    expect(await dbConnect()).toBe(connection);
    expect(await dbConnect()).toBe(connection);
    expect(connect).toHaveBeenCalledExactlyOnceWith(uri, {
      bufferCommands: false,
    });
  });
  it("retries a failed connection instead of caching the rejected promise", async () => {
    vi.stubEnv("MONGODB_URI", "mongodb://example.invalid/test");
    connect
      .mockRejectedValueOnce(new Error("temporary"))
      .mockResolvedValueOnce({ ready: true });
    const { default: dbConnect } = await import("@/lib/db");
    await expect(dbConnect()).rejects.toThrow("temporary");
    await expect(dbConnect()).resolves.toEqual({ ready: true });
    expect(connect).toHaveBeenCalledTimes(2);
  });
});
