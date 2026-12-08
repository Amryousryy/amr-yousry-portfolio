import { describe, it, expect } from "vitest";
import {
  HOMEPAGE_FEATURED_LIMIT,
  validateHomepagePayload,
  buildHomepageUpdates,
} from "@/lib/homepage-curation";

const ID_A = "507f1f77bcf86cd799439011";
const ID_B = "507f1f77bcf86cd799439012";
const ID_C = "507f1f77bcf86cd799439013";
const ID_D = "507f1f77bcf86cd799439014";
const ID_OVER1 = "507f1f77bcf86cd799439015";
const ID_OVER2 = "507f1f77bcf86cd799439016";

describe("validateHomepagePayload", () => {
  it("rejects a non-array payload", () => {
    expect(validateHomepagePayload("nope")).toMatchObject({ ok: false });
    expect(validateHomepagePayload(undefined)).toMatchObject({ ok: false });
  });

  it("rejects non-string entries", () => {
    expect(validateHomepagePayload([ID_A, 42])).toMatchObject({ ok: false });
  });

  it("rejects duplicate ids", () => {
    expect(validateHomepagePayload([ID_A, ID_A])).toMatchObject({ ok: false });
  });

  it("rejects malformed ids", () => {
    expect(validateHomepagePayload(["not-an-object-id"])).toMatchObject({ ok: false });
  });

  it("rejects payloads larger than the homepage limit", () => {
    const over = [ID_A, ID_B, ID_C, ID_D, ID_OVER1, ID_OVER2];
    const result = validateHomepagePayload(over);
    expect(result).toMatchObject({ ok: false });
    expect(result.ok === false && result.error).toContain(String(HOMEPAGE_FEATURED_LIMIT));
  });

  it("accepts a valid ordered list at exactly the limit", () => {
    const result = validateHomepagePayload([ID_A, ID_B, ID_C]);
    expect(result).toEqual({ ok: true, ids: [ID_A, ID_B, ID_C] });
  });
});

describe("buildHomepageUpdates", () => {
  const published = [
    { _id: ID_A, featured: true },
    { _id: ID_B, featured: true },
    { _id: ID_C, featured: false },
    { _id: ID_D, featured: true },
  ];

  it("assigns ordinal positions to every listed published project", () => {
    const built = buildHomepageUpdates([ID_C, ID_A, ID_B], published);
    expect(built).toMatchObject({ ok: true });

    if (!built.ok) return;
    const ops = built.operations.filter((op) => op.updateOne.update.$set.featured === true);
    expect(ops).toHaveLength(3);
    expect(ops[0].updateOne).toEqual({
      filter: { _id: ID_C },
      update: { $set: { featured: true, featuredOrder: 0 } },
    });
    expect(ops[1].updateOne).toEqual({
      filter: { _id: ID_A },
      update: { $set: { featured: true, featuredOrder: 1 } },
    });
    expect(ops[2].updateOne).toEqual({
      filter: { _id: ID_B },
      update: { $set: { featured: true, featuredOrder: 2 } },
    });
  });

  it("demotes currently-featured published projects that are not listed", () => {
    const built = buildHomepageUpdates([ID_C], published);
    expect(built).toMatchObject({ ok: true });

    if (!built.ok) return;
    const demoteOps = built.operations.filter((op) => op.updateOne.update.$set.featured === false);
    expect(demoteOps.map((op) => op.updateOne.filter._id).sort()).toEqual([ID_A, ID_B, ID_D]);
    for (const op of demoteOps) {
      expect(op.updateOne.update.$set.featuredOrder).toBe(0);
    }
  });

  it("rejects a listed id that is not published (draft can never surface)", () => {
    const draftId = "507f1f77bcf86cd799439099";
    const built = buildHomepageUpdates([draftId], published);
    expect(built).toMatchObject({ ok: false });
    expect(built.ok === false && built.error).toContain(draftId);
  });

  it("rejects an unknown id that does not exist at all", () => {
    const built = buildHomepageUpdates([ID_OVER1], published);
    expect(built).toMatchObject({ ok: false });
  });

  it("produces no operations when an empty list is saved (clears the homepage)", () => {
    const built = buildHomepageUpdates([], published);
    expect(built).toMatchObject({ ok: true });
    if (!built.ok) return;
    expect(built.operations).toHaveLength(3);
    expect(built.operations.every((op) => op.updateOne.update.$set.featured === false)).toBe(true);
  });
});