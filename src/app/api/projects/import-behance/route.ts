import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  canonicalBehanceUrl,
  fetchBehancePage,
  parseBehancePage,
  MAX_BEHANCE_HTML_BYTES,
} from "@/lib/projects/behance-import";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session)
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  // This endpoint analyzes only. Saving uses the existing validated project API.
  const reader = request.body?.getReader();
  if (!reader)
    return Response.json(
      { error: "A project URL is required." },
      { status: 400 },
    );
  let body = "";
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BEHANCE_HTML_BYTES + 500_000) {
        await reader.cancel();
        return Response.json(
          { error: "Saved page is too large. Maximum size is 3 MB." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    body = Buffer.concat(chunks).toString("utf8");
    const input: unknown = JSON.parse(body);
    if (
      !input ||
      typeof input !== "object" ||
      !("url" in input) ||
      typeof input.url !== "string"
    )
      throw new Error("A project URL is required.");
    const source = canonicalBehanceUrl(input.url);
    const savedHtml = "html" in input ? input.html : undefined;
    if (savedHtml !== undefined && typeof savedHtml !== "string")
      throw new Error("Saved page must be HTML text.");
    const html = savedHtml || (await fetchBehancePage(source));
    return Response.json(
      { data: parseBehancePage(html, source) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof SyntaxError
        ? "The import request is invalid."
        : error instanceof Error &&
            error.name !== "TimeoutError" &&
            error.name !== "TypeError"
          ? error.message
          : "Behance could not be reached. Use Import saved page.";
    return Response.json(
      { error: message },
      { status: 422, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
