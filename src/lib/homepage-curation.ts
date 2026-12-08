/**
 * Homepage curation helpers.
 *
 * The homepage is a curated, strictly ordered list of published projects.
 * Visibility and order are stored on the project (featured = visible,
 * featuredOrder = position), but the ADMIN never touches numbers directly:
 * the curation screen drags items and persists an ordered id list through
 * /api/homepage. This module is the pure, testable core of that contract.
 */

export const HOMEPAGE_FEATURED_LIMIT = 3;

const MONGO_ID_RE = /^[0-9a-fA-F]{24}$/;

export function isValidMongoId(id: string): boolean {
  return MONGO_ID_RE.test(id);
}

export type HomepagePayloadResult =
  | { ok: true; ids: string[] }
  | { ok: false; error: string };

export interface HomepageDocRef {
  _id: unknown;
  featured?: boolean;
}

export interface HomepageBulkOp {
  updateOne: {
    filter: { _id: string };
    update: { $set: Record<string, unknown> };
  };
}

/**
 * Validates an incoming homepage order payload (shape, duplicate ids, id
 * format and the homepage cap). Existence/published-only enforcement happens
 * against the DB in `buildHomepageUpdates`.
 */
export function validateHomepagePayload(
  projectIds: unknown,
  limit: number = HOMEPAGE_FEATURED_LIMIT,
): HomepagePayloadResult {
  if (!Array.isArray(projectIds)) {
    return { ok: false, error: "projectIds must be an array of project ids" };
  }
  if (projectIds.some((id) => typeof id !== "string")) {
    return { ok: false, error: "projectIds must contain only project ids" };
  }
  if (projectIds.length > limit) {
    return {
      ok: false,
      error: `The homepage shows at most ${limit} projects. Remove ${projectIds.length - limit} before saving.`,
    };
  }
  if (new Set(projectIds).size !== projectIds.length) {
    return { ok: false, error: "projectIds contains duplicate project ids" };
  }
  const invalid = projectIds.filter((id) => !isValidMongoId(id as string));
  if (invalid.length > 0) {
    return { ok: false, error: `Invalid project id: ${invalid[0]}` };
  }
  return { ok: true, ids: projectIds as string[] };
}

/**
 * Builds the bulk-write operations that turn `ids` into the homepage's exact
 * visible set + order. Every listed id must exist among the published docs (a
 * draft can never be made publicly visible through a malformed request), and
 * any currently-featured published project that is NOT listed is demoted.
 */
export function buildHomepageUpdates(
  ids: string[],
  publishedDocs: HomepageDocRef[],
): { ok: true; operations: HomepageBulkOp[] } | { ok: false; error: string } {
  const byId = new Map<string, HomepageDocRef>();
  for (const doc of publishedDocs) {
    byId.set(String(doc._id), doc);
  }

  const unknown = ids.filter((id) => !byId.has(id));
  if (unknown.length > 0) {
    const shown = unknown.length > 3 ? `${unknown.slice(0, 3).join(", ")}…` : unknown.join(", ");
    return {
      ok: false,
      error: `Not found or not published: ${shown}`,
    };
  }

  const operations: HomepageBulkOp[] = [];
  const listed = new Set(ids);

  ids.forEach((id, index) => {
    operations.push({
      updateOne: {
        filter: { _id: id },
        update: { $set: { featured: true, featuredOrder: index } },
      },
    });
  });

  for (const doc of publishedDocs) {
    if (doc.featured && !listed.has(String(doc._id))) {
      operations.push({
        updateOne: {
          filter: { _id: String(doc._id) },
          update: { $set: { featured: false, featuredOrder: 0 } },
        },
      });
    }
  }

  return { ok: true, operations };
}