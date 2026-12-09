import type {
  Project,
  ProjectMedia,
  ProjectMediaItem,
  SocialProofItem,
  QuickFacts,
  BeforeAfter,
} from "@/types/project-static";
import dbConnect from "@/lib/db";
import ProjectModel from "@/models/Project";
import {
  getMediaKind,
  getEmbeddableVideoUrl,
  getMediaProvider,
} from "@/lib/media/config";
import {
  getAllProjects as getStaticAllProjects,
  getProjectBySlug as getStaticProjectBySlug,
  featuredProjects as staticFeaturedProjects,
} from "@/data/projects";
import { formatCategory } from "@/lib/projects/categories";
import {
  getCanonicalProjectSlug,
  LEGACY_PROJECT_REDIRECTS,
} from "@/lib/projects/canonical-slugs";
import { toPlainText } from "@/lib/text";

function normalizeStrings(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => toPlainText(item));
}

function normalizeDetailedResults(
  arr: unknown,
): { label: string; value: string }[] {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => {
    if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      return {
        label: toPlainText(obj.label),
        value: toPlainText(obj.value),
      };
    }
    return { label: "", value: "" };
  });
}

function normalizeCaseStudyMedia(arr: unknown): ProjectMedia[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => {
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        return {
          type: (obj.type as ProjectMedia["type"]) || "image",
          src: toPlainText(obj.src),
          alt: toPlainText(obj.alt, undefined),
          caption: toPlainText(obj.caption, undefined),
          title: toPlainText(obj.title, undefined),
          description: toPlainText(obj.description, undefined),
        } as ProjectMedia;
      }
      return null;
    })
    .filter((m): m is ProjectMedia => m !== null);
}

function normalizeMediaItems(
  doc: Record<string, unknown>,
  title: string,
): ProjectMediaItem[] {
  const items: ProjectMediaItem[] = [];
  const seen = new Set<string>();

  const addItem = (
    src: string,
    alt?: string,
    caption?: string,
    title?: string,
    description?: string,
  ) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    const kind = getMediaKind(src);
    const embedUrl = getEmbeddableVideoUrl(src);
    items.push({
      kind,
      src,
      embedUrl: embedUrl || undefined,
      provider: getMediaProvider(src),
      alt,
      caption,
      title,
      description,
    });
  };

  const caseStudyMedia = normalizeCaseStudyMedia(doc.caseStudyMedia) || [];
  for (const m of caseStudyMedia) {
    if (m.src) addItem(m.src, m.alt, m.caption, m.title, m.description);
  }

  const gallery = normalizeStrings(doc.gallery);
  for (const url of gallery) {
    if (url) addItem(url, title);
  }

  if (items.length === 0) {
    // A Behance-style story owns its media order; do not add the cover again
    // as a fallback gallery when the project already has story media.
    if (
      Array.isArray(doc.sections) &&
      doc.sections.some((s) => Array.isArray(s?.media) && s.media.length > 0)
    )
      return items;
    const imageUrl = toPlainText(doc.image) || "";
    const videoUrl = toPlainText(doc.video) || "";
    if (imageUrl) addItem(imageUrl, title);
    if (videoUrl) addItem(videoUrl, title);
  }

  return items;
}

function withMedia(project: Project): Project {
  if (project.media && project.media.length > 0) return project;
  const items: ProjectMediaItem[] = [];
  const addItem = (
    src: string,
    alt?: string,
    caption?: string,
    title?: string,
    description?: string,
  ) => {
    if (!src) return;
    const kind = getMediaKind(src);
    items.push({
      kind,
      src,
      embedUrl: getEmbeddableVideoUrl(src) || undefined,
      provider: getMediaProvider(src),
      alt,
      caption,
      title,
      description,
    });
  };
  if (project.caseStudyMedia) {
    for (const m of project.caseStudyMedia)
      addItem(m.src, m.alt, m.caption, m.title, m.description);
  }
  if (items.length === 0 && project.thumbnail)
    addItem(project.thumbnail, project.title);
  return { ...project, media: items };
}

function toPublicProject(doc: Record<string, unknown>): Project {
  const clientVal =
    toPlainText(doc.client) || toPlainText(doc.clientName) || "";
  const imageUrl = toPlainText(doc.image) || "";
  const title = toPlainText(doc.title);
  const rawSeo = doc.seo as Record<string, unknown> | undefined;
  const seo = rawSeo
    ? {
        title: toPlainText(rawSeo.title, undefined),
        description: toPlainText(rawSeo.description, undefined),
        keywords: normalizeStrings(rawSeo.keywords),
      }
    : undefined;
  return {
    id: (doc._id as { toString(): string }).toString(),
    slug: getCanonicalProjectSlug(toPlainText(doc.slug)),
    title,
    sections: Array.isArray(doc.sections)
      ? doc.sections.map((s: Record<string, unknown>) => ({
          id: toPlainText(s.id),
          title: toPlainText(s.title),
          content: toPlainText(s.content),
          media: Array.isArray(s.media)
            ? s.media
                .filter(
                  (m: Record<string, unknown>) =>
                    ["image", "video"].includes(String(m.type)) &&
                    typeof m.url === "string" &&
                    /^https?:\/\//.test(m.url),
                )
                .map((m: Record<string, unknown>) => ({
                  type: m.type as "image" | "video",
                  url: String(m.url),
                }))
            : [],
        }))
      : [],
    client: clientVal,
    category: formatCategory(toPlainText(doc.category)),
    categories: normalizeStrings(doc.categories),
    services: normalizeStrings(doc.services),
    summary:
      toPlainText(doc.shortDescription) ||
      toPlainText(doc.fullDescription) ||
      "",
    thumbnail: imageUrl,
    mainResult: toPlainText(doc.mainResult) || toPlainText(doc.results) || "",
    featured: (doc.featured as boolean) || false,
    bannerImage: imageUrl,
    problem: toPlainText(doc.problem) || "",
    solution:
      toPlainText(doc.solution) ||
      toPlainText(doc.idea) ||
      toPlainText(doc.strategy) ||
      "",
    execution: toPlainText(doc.execution) || "",
    detailedResults: normalizeDetailedResults(doc.detailedResults),
    keyDecisions: doc.keyDecisions as
      | {
          decision: string;
          reason: string;
          alternativeConsidered?: string;
          whyRejected?: string;
          impact: string;
        }[]
      | undefined,
    outcomeNarrative: toPlainText(doc.outcomeNarrative, undefined),
    quickFacts: doc.quickFacts as QuickFacts | undefined,
    beforeAfter: doc.beforeAfter as BeforeAfter | undefined,
    socialProof: doc.socialProof as SocialProofItem[] | undefined,
    caseStudyMedia: normalizeCaseStudyMedia(doc.caseStudyMedia),
    heroVideo: toPlainText(doc.video) || undefined,
    media: normalizeMediaItems(doc, title),
    seo:
      seo && (seo.title !== undefined || seo.description !== undefined)
        ? (seo as { title?: string; description?: string; keywords?: string[] })
        : undefined,
  };
}

async function tryDb<T>(fn: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    await dbConnect();
    return await fn();
  } catch {
    return fallback();
  }
}

export async function getPublicProjects(): Promise<Project[]> {
  return tryDb(
    async () => {
      const docs = await ProjectModel.find({ status: "published" })
        .sort({ displayOrder: 1, createdAt: -1 })
        .lean();

      return docs.map((doc) =>
        toPublicProject(doc as unknown as Record<string, unknown>),
      );
    },
    () => getStaticAllProjects().map(withMedia),
  );
}

export async function getFeaturedProjects(limit = 3): Promise<Project[]> {
  return tryDb(
    async () => {
      const docs = await ProjectModel.find({
        status: "published",
        featured: true,
      })
        .sort({ featuredOrder: 1, createdAt: -1 })
        .lean();

      const cmsFeatured = docs.map((doc) =>
        toPublicProject(doc as unknown as Record<string, unknown>),
      );

      return cmsFeatured.slice(0, limit);
    },
    () => staticFeaturedProjects.slice(0, limit).map(withMedia),
  );
}

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  // A legacy slug (e.g. one referenced by an old inbound link) is resolved to
  // its canonical identity BEFORE any lookup, so it can never materialize a
  // stale project page even if a redirect was bypassed.
  const canonicalSlug = getCanonicalProjectSlug(slug);

  return tryDb(
    async () => {
      const aliases = LEGACY_PROJECT_REDIRECTS.filter(
        ({ canonical }) => canonical === canonicalSlug,
      ).map(({ legacy }) => legacy);
      const doc =
        (await ProjectModel.findOne({ slug: canonicalSlug }).lean()) ??
        (aliases.length
          ? await ProjectModel.findOne({ slug: { $in: aliases } }).lean()
          : null);
      if (!doc) return getStaticProjectBySlug(canonicalSlug) ?? null;
      const project = doc as unknown as Record<string, unknown>;
      return project.status === "published" ? toPublicProject(project) : null;
    },
    () => getStaticProjectBySlug(canonicalSlug) ?? null,
  );
}

/**
 * Admin-only preview lookup by id (used by /preview/project/[id]).
 *
 * Unlike `getProjectBySlug` there is NO status filter here: drafts and
 * published projects are both returned so an authorized editor can preview
 * exactly what the public renderer will produce after publishing. The SAME
 * `toPublicProject` mapping is applied, so a preview is pixel-identical to the
 * live page. This must never be reachable by anonymous visitors — callers are
 * required to gate on an authenticated admin session (see the preview route).
 * Static-fallback projects have no CMS/editor record, so the static fallback
 * here is `null` (renders 404) when the DB is unavailable or the id is unknown.
 */
export async function getPublicProjectForPreview(
  id: string,
): Promise<Project | null> {
  return tryDb(
    async () => {
      const doc = await ProjectModel.findById(id).lean();
      if (!doc) return null;
      return toPublicProject(doc as unknown as Record<string, unknown>);
    },
    () => null,
  );
}

/**
 * Canonical slugs served by /projects/[slug]: the union of published DB slugs
 * and static-fallback slugs (deduped). Used by generateStaticParams and the
 * sitemap so static-only projects are always reachable and indexed, and so the
 * two sources can never drift apart regardless of DB availability.
 */
export async function getPublicProjectSlugs(): Promise<string[]> {
  // Keep static routes materialized so a CMS item can be republished via ISR.
  const publishedSlugs = (await getPublicProjectEntries()).map(
    ({ slug }) => slug,
  );
  return Array.from(
    new Set([
      ...publishedSlugs,
      ...getStaticAllProjects().map(({ slug }) => slug),
    ]),
  );
}

export async function getPublicProjectEntries(): Promise<
  { slug: string; lastModified?: Date }[]
> {
  const staticEntries = getStaticAllProjects().map(({ slug }) => ({ slug }));
  return tryDb(
    async () => {
      const docs = await ProjectModel.find({})
        .select("slug status updatedAt")
        .lean();
      const bySlug = new Map<
        string,
        { published: boolean; lastModified?: Date; canonical: boolean }
      >();
      for (const doc of docs as unknown as Record<string, unknown>[]) {
        const rawSlug = toPlainText(doc.slug);
        if (!rawSlug) continue;
        const slug = getCanonicalProjectSlug(rawSlug);
        if (bySlug.get(slug)?.canonical) continue;
        bySlug.set(slug, {
          published: doc.status === "published",
          canonical: slug === rawSlug,
          lastModified:
            doc.updatedAt instanceof Date ? doc.updatedAt : undefined,
        });
      }
      const published = [...bySlug].flatMap(([slug, record]) =>
        record.published ? [{ slug, lastModified: record.lastModified }] : [],
      );
      return [
        ...published,
        ...staticEntries.filter(({ slug }) => !bySlug.has(slug)),
      ];
    },
    () => staticEntries,
  );
}
