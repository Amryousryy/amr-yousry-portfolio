import { afterEach, describe, expect, it, vi } from "vitest";
import { createFrameDecoder } from "@/components/sections/hero/frameDecoder";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage?: (event: { data: { id: number; bitmap?: ImageBitmap; failed?: boolean } }) => void;
  onerror?: (event: { preventDefault(): void }) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() { FakeWorker.instances.push(this); }
}

afterEach(() => { vi.unstubAllGlobals(); FakeWorker.instances = []; });

describe("hero bitmap worker lifecycle", () => {
  it("transfers ownership of a decoded bitmap back to the bounded pipeline", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const decoder = createFrameDecoder();
    const result = decoder.decode(new Blob());
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    FakeWorker.instances[0].onmessage!({ data: { id: 0, bitmap } });
    expect(await result).toBe(bitmap);
    decoder.dispose();
    expect(bitmap.close).not.toHaveBeenCalled();
  });

  it("falls back when worker image decoding is unavailable", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    const decoder = createFrameDecoder();
    const result = decoder.decode(new Blob());
    FakeWorker.instances[0].onmessage!({ data: { id: 0, failed: true } });
    expect(await result).toBe(bitmap);
    expect(FakeWorker.instances[0].terminate).toHaveBeenCalledOnce();
    decoder.dispose();
  });

  it("rejects pending decodes and closes late bitmaps after unmount", async () => {
    vi.stubGlobal("Worker", FakeWorker);
    const decoder = createFrameDecoder();
    const result = decoder.decode(new Blob());
    const rejection = expect(result).rejects.toMatchObject({ name: "AbortError" });
    decoder.dispose();
    await rejection;
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    FakeWorker.instances[0].onmessage!({ data: { id: 0, bitmap } });
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(FakeWorker.instances[0].terminate).toHaveBeenCalledOnce();
  });

  it("continues rendering when Worker construction is blocked", async () => {
    vi.stubGlobal("Worker", class { constructor() { throw new Error("blocked"); } });
    const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    const decoder = createFrameDecoder();
    expect(await decoder.decode(new Blob())).toBe(bitmap);
    decoder.dispose();
  });
});
