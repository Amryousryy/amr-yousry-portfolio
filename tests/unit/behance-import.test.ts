import { describe, it, expect, vi } from "vitest";
import {
  canonicalBehanceUrl,
  fetchBehancePage,
  parseBehancePage,
  safeBehanceImage,
  safeImportedVideo,
  MAX_BEHANCE_HTML_BYTES,
} from "@/lib/projects/behance-import";
import { projectCreateSchema } from "@/lib/validation/project";
import { buildQuickProjectShell } from "@/lib/projects/quick-create";
import { getEmbeddableVideoUrl } from "@/lib/media/config";

const source =
  "https://www.behance.net/gallery/236278681/Cars-Social-Media-Project";
const image =
  "https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/c23844236278681.68e820e7564fb.png";
// Selectors and image URLs observed on the owner's public Cars project; text and
// video modules are synthetic, to exercise mixed content and hostile input.
const html = `<html><head><meta property="og:url" content="${source}"><meta property="og:title" content="Cars Social Media Project"><meta property="og:image" content="${image}"></head><body>
<img src="https://example.org/avatar.png"><div id="project-modules">
<section><div class="js-project-module image"><div class="project-module__actions">Save Permalink</div><img src="${image.replace("fs_webp", "max_632_webp")}" srcset="${image} 1x, ${image.replace("fs_webp", "1400_webp")} 1x"></div></section>
<section><div class="js-project-module text"><p>Design &amp; direction</p><p>Second paragraph</p><script>throw new Error('never execute')</script></div></section>
<section><div class="js-project-module embed"><iframe src="https://player.vimeo.com/video/123456"></iframe></div></section>
<section><div class="js-project-module image"><img src="${image}"></div></section>
</div><footer>Not project content</footer></body></html>`;

describe("Behance import", () => {
  it("preserves content order, full resolution, intentional repeated images and inert text", () => {
    const result = parseBehancePage(html, source);
    expect(result.counts).toEqual({
      modules: 4,
      images: 2,
      videos: 1,
      text: 1,
      unsupported: 0,
    });
    expect(result.sections.map((s) => s.media[0]?.type || "text")).toEqual([
      "image",
      "text",
      "video",
      "image",
    ]);
    expect(result.sections[0].media[0].url).toBe(image);
    expect(result.sections[1].content).toBe(
      "Design & direction\n\nSecond paragraph",
    );
    expect(JSON.stringify(result.sections)).not.toMatch(
      /Permalink|throw new|footer|avatar/,
    );
    const draft = projectCreateSchema.parse({
      ...buildQuickProjectShell({ title: result.title, slug: "cars-import" }),
      image: result.cover,
      sections: result.sections,
    });
    expect(draft.status).toBe("draft");
    expect(draft.sections).toEqual(result.sections);
    expect(result.warnings.join(" ")).toContain("hosted on Behance");
  });
  it.each([
    "http://www.behance.net/gallery/123/a",
    "https://evil.test/gallery/123/a",
    "https://www.behance.net.evil.test/gallery/123/a",
    "https://user:pass@www.behance.net/gallery/123/a",
    "https://www.behance.net:444/gallery/123/a",
    "https://www.behance.net/amryousry3",
    "https://127.0.0.1/gallery/123/a",
    "https://www.behance.net/gallery/123/a/modules/42",
  ])("rejects unsafe/non-project URL %s", (value) => {
    expect(() => canonicalBehanceUrl(value)).toThrow();
  });
  it("canonicalizes a project and strips query/fragment", () =>
    expect(canonicalBehanceUrl(source + "?tracking_source=x#comments")).toBe(
      source,
    ));
  it("refuses cover-only and wrong-project files", () => {
    expect(() =>
      parseBehancePage(
        `<meta property="og:url" content="${source}"><meta property="og:title" content="Cover only">`,
        source,
      ),
    ).toThrow(/No project content/);
    expect(() =>
      parseBehancePage(html.replace(/236278681/g, "99999"), source),
    ).toThrow(/does not match/);
    expect(() =>
      parseBehancePage("x".repeat(MAX_BEHANCE_HTML_BYTES + 1), source),
    ).toThrow(/3 MB/);
  });
  it("counts unsupported media rather than silently claiming completion", () => {
    const result = parseBehancePage(
      html.replace(
        "https://player.vimeo.com/video/123456",
        "https://evil.test/frame",
      ),
      source,
    );
    expect(result.counts.unsupported).toBe(1);
    expect(result.warnings[0]).toContain("could not be imported");
    expect(result.counts.videos).toBe(0);
  });
  it("rejects local, data, tracking and executable asset URLs", () => {
    for (const value of [
      "javascript:alert(1)",
      "data:image/svg+xml,test",
      "http://127.0.0.1/x.png",
      "https://evil.test/x.png",
      "https://mir-s3-cdn-cf.behance.net/user/a.png",
    ])
      expect(safeBehanceImage(value)).toBe("");
    expect(
      safeImportedVideo("https://www.youtube.com/embed/xyz?autoplay=1"),
    ).toBe("https://www.youtube.com/embed/xyz");
    expect(
      safeImportedVideo("https://player.vimeo.com.evil.test/video/42"),
    ).toBe("");
    expect(
      safeImportedVideo(
        "https://player.vimeo.com/video/123?h=abc123&autoplay=1",
      ),
    ).toBe("https://player.vimeo.com/video/123?h=abc123");
    expect(
      getEmbeddableVideoUrl("https://player.vimeo.com/video/123?h=abc123"),
    ).toBe("https://player.vimeo.com/video/123?h=abc123");
    expect(getEmbeddableVideoUrl("https://www.youtube.com/embed/abcd")).toBe(
      "https://www.youtube.com/embed/abcd",
    );
  });
  it("does not follow redirects to internal hosts or other projects", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { location: "http://127.0.0.1/private" },
        }),
      );
    await expect(fetchBehancePage(source, fetcher)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      redirect: "manual",
      cache: "no-store",
    });
    fetcher.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "/gallery/999/other" },
      }),
    );
    await expect(fetchBehancePage(source, fetcher)).rejects.toThrow(
      /different project/,
    );
  });
  it("offers saved-page fallback when blocked and bounds streamed responses", async () => {
    await expect(
      fetchBehancePage(
        source,
        vi.fn().mockResolvedValue(new Response("blocked", { status: 403 })),
      ),
    ).rejects.toThrow(/saved page/);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_BEHANCE_HTML_BYTES + 1));
        controller.close();
      },
    });
    await expect(
      fetchBehancePage(
        source,
        vi
          .fn()
          .mockResolvedValue(
            new Response(stream, { headers: { "content-type": "text/html" } }),
          ),
      ),
    ).rejects.toThrow(/3 MB/);
    expect(
      await fetchBehancePage(
        source,
        vi
          .fn()
          .mockResolvedValue(
            new Response(html, { headers: { "content-type": "text/html" } }),
          ),
      ),
    ).toBe(html);
  });
});
