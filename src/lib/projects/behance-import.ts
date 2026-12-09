import { load } from "cheerio";
import type { ProjectCreateInput } from "@/lib/validation/project";

export const MAX_BEHANCE_HTML_BYTES = 3_000_000;
export type BehanceSection = ProjectCreateInput["sections"][number];
export interface BehanceImportPreview {
  sourceUrl: string;
  title: string;
  description: string;
  cover: string;
  sections: BehanceSection[];
  warnings: string[];
  counts: {
    modules: number;
    images: number;
    videos: number;
    text: number;
    unsupported: number;
  };
}

export function canonicalBehanceUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid Behance project URL.");
  }
  if (
    url.protocol !== "https:" ||
    !["www.behance.net", "behance.net"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port ||
    !/^\/gallery\/\d+(?:\/[^/]+)?\/?$/.test(url.pathname)
  ) {
    throw new Error(
      "Use a public https://www.behance.net/gallery/... project URL.",
    );
  }
  return `https://www.behance.net${url.pathname.replace(/\/$/, "")}`;
}

export function safeBehanceImage(value: string): string {
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      u.hostname === "mir-s3-cdn-cf.behance.net" &&
      !u.username &&
      !u.password &&
      !u.port &&
      /^\/(project_modules|projects)\//.test(u.pathname)
      ? u.href
      : "";
  } catch {
    return "";
  }
}

// Deliberately allow only players supported by our CSP. No raw iframe HTML is saved.
export function safeImportedVideo(value: string): string {
  try {
    const u = new URL(value.startsWith("//") ? `https:${value}` : value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return "";
    if (
      ["www.youtube.com", "www.youtube-nocookie.com"].includes(u.hostname) &&
      /^\/embed\/[\w-]+$/.test(u.pathname)
    )
      return `https://www.youtube.com${u.pathname}`;
    if (
      u.hostname === "player.vimeo.com" &&
      /^\/video\/\d+$/.test(u.pathname)
    ) {
      const hash = u.searchParams.get("h");
      return `https://player.vimeo.com${u.pathname}${hash && /^[a-f0-9]+$/i.test(hash) ? `?h=${hash}` : ""}`;
    }
    if (
      ["mir-s3-cdn-cf.behance.net", "video.behance.net"].includes(u.hostname) &&
      /\.(mp4|webm)(?:$)/i.test(u.pathname)
    )
      return u.href;
    return "";
  } catch {
    return "";
  }
}

function plain(html: string): string {
  const $ = load(html);
  $("script,style,button,.project-module__actions").remove();
  $("br").replaceWith("\n");
  $("p,h1,h2,h3,li").append("\n\n");
  $("div").append("\n");
  return $.root()
    .text()
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim()
    .slice(0, 30_000);
}

export function parseBehancePage(
  html: string,
  source: string,
): BehanceImportPreview {
  const sourceUrl = canonicalBehanceUrl(source);
  if (Buffer.byteLength(html, "utf8") > MAX_BEHANCE_HTML_BYTES)
    throw new Error("Saved page exceeds the 3 MB limit.");
  const $ = load(html);
  const pageUrl =
    $('link[rel="canonical"]').attr("href") ||
    $('meta[property="og:url"]').attr("content");
  if (
    !pageUrl ||
    canonicalBehanceUrl(pageUrl).split("/")[4] !== sourceUrl.split("/")[4]
  )
    throw new Error("This saved page does not match the Behance project URL.");
  const title = (
    $('meta[property="og:title"]').attr("content") || $("h1").first().text()
  )
    .replace(/\s*::\s*Behance\s*$/i, "")
    .trim()
    .slice(0, 200);
  const description = plain(
    $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content") ||
      "",
  )
    .replace(/\s+/g, " ")
    .slice(0, 600);
  let modules = $("#project-modules .js-project-module");
  if (!modules.length) modules = $("#project-modules .project-module");
  if (!modules.length)
    throw new Error(
      "No project content was found. Open the complete project, let its media load, then save it as Webpage, HTML only and try again. A cover alone cannot be imported.",
    );
  if (modules.length > 150)
    throw new Error("This project exceeds the 150-module import limit.");
  const sections: BehanceSection[] = [];
  const counts = {
    modules: modules.length,
    images: 0,
    videos: 0,
    text: 0,
    unsupported: 0,
  };
  modules.each((index, module) => {
    const unsupportedBefore = counts.unsupported;
    const node = $(module).clone();
    node.find(".project-module__actions,script,style,button,.spacer").remove();
    const media: BehanceSection["media"] = [];
    node.find("img,video,iframe").each((_, element) => {
      const el = $(element);
      if (element.tagName === "img") {
        const candidates = [
          el.attr("data-src"),
          el.attr("src"),
          ...(el.attr("srcset") || "")
            .split(",")
            .map((v) => v.trim().split(/\s+/)[0]),
        ]
          .filter((v): v is string => !!v)
          .map(safeBehanceImage)
          .filter(Boolean);
        const src =
          candidates.find((v) => v.includes("/fs")) || candidates.at(-1);
        if (src) {
          media.push({ type: "image", url: src });
          counts.images++;
        } else counts.unsupported++;
      } else {
        const raw =
          el.attr("src") ||
          el.attr("data-src") ||
          el.find("source").first().attr("src") ||
          "";
        const url = safeImportedVideo(raw);
        if (url) {
          media.push({ type: "video", url });
          counts.videos++;
        } else counts.unsupported++;
      }
    });
    node.find("img,video,iframe,noscript").remove();
    const content = plain(node.html() || "");
    if (content) counts.text++;
    if (!content && !media.length) {
      if (counts.unsupported === unsupportedBefore) counts.unsupported++;
      return;
    }
    sections.push({ id: `behance-${index + 1}`, title: "", content, media });
  });
  if (!sections.length || !title)
    throw new Error(
      "The page does not contain enough project content to import.",
    );
  if (sections.flatMap((s) => s.media).length > 200)
    throw new Error("This project exceeds the 200-media import limit.");
  const cover =
    safeBehanceImage($('meta[property="og:image"]').attr("content") || "") ||
    sections.flatMap((s) => s.media).find((m) => m.type === "image")?.url ||
    "";
  const warnings = [
    "Images remain hosted on Behance. Keep the source project public, or replace these URLs with uploads in the editor.",
    "Only published project content is imported. Editable design files, comments, appreciations and Behance layout styling are not included.",
  ];
  if (counts.unsupported)
    warnings.unshift(
      `${counts.unsupported} media/module item(s) could not be imported. Review the source before publishing.`,
    );
  return { sourceUrl, title, description, cover, sections, warnings, counts };
}

export async function fetchBehancePage(
  source: string,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  let target = canonicalBehanceUrl(source);
  const signal = AbortSignal.timeout(15_000);
  for (let redirect = 0; redirect < 3; redirect++) {
    const response = await fetcher(target, {
      redirect: "manual",
      signal,
      cache: "no-store",
      headers: { Accept: "text/html" },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) break;
      const next = canonicalBehanceUrl(new URL(location, target).href);
      if (next.split("/")[4] !== target.split("/")[4])
        throw new Error("Behance redirected to a different project.");
      target = next;
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(
        "Behance could not provide the page automatically. Use Import saved page below.",
      );
    }
    if (!response.headers.get("content-type")?.includes("text/html")) {
      await response.body?.cancel();
      throw new Error("Behance did not return an HTML project page.");
    }
    if (
      Number(response.headers.get("content-length")) > MAX_BEHANCE_HTML_BYTES
    ) {
      await response.body?.cancel();
      throw new Error("Project page exceeds the 3 MB import limit.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Behance returned an empty page.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BEHANCE_HTML_BYTES)
          throw new Error("Project page exceeds the 3 MB import limit.");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("Behance redirected too many times. Use Import saved page.");
}
