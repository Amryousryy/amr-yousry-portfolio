// Decode away from the scrolling thread. Only the decoded bitmap is transferred
// back; ownership then belongs to the pipeline's existing bounded cache.
self.onmessage = async (event: MessageEvent<{ id: number; blob: Blob }>) => {
  const { id, blob } = event.data;
  try {
    const bitmap = await createImageBitmap(blob);
    self.postMessage({ id, bitmap }, { transfer: [bitmap] });
  } catch {
    self.postMessage({ id, failed: true });
  }
};

export {};
