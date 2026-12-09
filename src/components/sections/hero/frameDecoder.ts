interface PendingDecode {
  blob: Blob;
  resolve: (bitmap: ImageBitmap) => void;
  reject: (error: unknown) => void;
}

export function createFrameDecoder() {
  let worker: Worker | null = null;
  let unavailable = false;
  let disposed = false;
  let sequence = 0;
  const pending = new Map<number, PendingDecode>();

  const fallback = (entry: PendingDecode) => {
    void createImageBitmap(entry.blob).then(bitmap => {
      if (disposed) {
        bitmap.close();
        entry.reject(new DOMException("Decoder disposed", "AbortError"));
      } else entry.resolve(bitmap);
    }, entry.reject);
  };

  const stopWorker = () => {
    unavailable = true;
    worker?.terminate();
    worker = null;
    for (const entry of pending.values()) fallback(entry);
    pending.clear();
  };

  return {
    decode(blob: Blob): Promise<ImageBitmap> {
      if (disposed) return Promise.reject(new DOMException("Decoder disposed", "AbortError"));
      if (!worker && !unavailable) {
        try {
          worker = new Worker(new URL("./frameDecoder.worker.ts", import.meta.url), { type: "module" });
          worker.onmessage = (event: MessageEvent<{ id: number; bitmap?: ImageBitmap; failed?: boolean }>) => {
            const entry = pending.get(event.data.id);
            pending.delete(event.data.id);
            if (!entry || disposed) { event.data.bitmap?.close(); return; }
            if (event.data.bitmap) entry.resolve(event.data.bitmap);
            else { fallback(entry); stopWorker(); }
          };
          worker.onerror = (event) => { event.preventDefault(); stopWorker(); };
        } catch {
          unavailable = true;
        }
      }
      return new Promise((resolve, reject) => {
        const entry = { blob, resolve, reject };
        if (!worker) { fallback(entry); return; }
        const id = sequence++;
        pending.set(id, entry);
        try { worker.postMessage({ id, blob }); }
        catch { stopWorker(); }
      });
    },
    dispose() {
      disposed = true;
      worker?.terminate();
      worker = null;
      for (const entry of pending.values()) entry.reject(new DOMException("Decoder disposed", "AbortError"));
      pending.clear();
    },
  };
}
