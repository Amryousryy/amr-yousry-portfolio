import { describe, it, expect } from "vitest";
import { checkReadiness } from "@/lib/validation/project-readiness";

function readyProject(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: "Alpha Project",
    slug: "alpha-project",
    shortDescription: "A short description",
    category: "Branding",
    categories: ["Branding"],
    image: "/images/alpha.jpg",
    services: ["Brand Strategy"],
    tags: ["brand"],
    detailedResults: [{ label: "Approval", value: "98%" }],
    clientName: "ACME",
    year: "2025",
    problem: "A problem to solve",
    strategy: "A strategy",
    solution: "A solution",
    execution: "An execution",
    results: "Results achieved",
    caseStudyMedia: [],
    gallery: ["/images/gallery.jpg"],
    sections: [],
    status: "published",
    ...overrides,
  };
}

describe("checkReadiness — public-output alignment", () => {
  it("does NOT block publishing when fullDescription is empty (it never renders publicly)", () => {
    const result = checkReadiness(readyProject({ fullDescription: "" }));
    expect(result.isPublishReady).toBe(true);
    expect(result.issues.find((i) => i.field === "fullDescription")).toBeUndefined();
  });

  it("does NOT warn about sections when empty (sections never render publicly)", () => {
    const result = checkReadiness(readyProject({ sections: [] }));
    expect(result.isPublishReady).toBe(true);
    expect(result.issues.find((i) => i.field === "sections")).toBeUndefined();
  });

  it("still blocks on the core fields the public page actually consumes", () => {
    const result = checkReadiness(readyProject({ title: "" }));
    const blocking = result.issues.filter((i) => i.severity === "blocking").map((i) => i.field);
    expect(blocking).toContain("title");
    expect(result.isPublishReady).toBe(false);
  });

  it("warns when the problem chapter has no content, and clears once present", () => {
    const missing = checkReadiness(readyProject({ problem: "" }));
    expect(missing.issues.find((i) => i.field === "problem")?.severity).toBe("warning");
    const present = checkReadiness(readyProject());
    expect(present.issues.find((i) => i.field === "problem")).toBeUndefined();
  });

  it("aligns the strategy warning with the public solution chapter (strategy stands in for solution)", () => {
    const none = checkReadiness(readyProject({ strategy: "", idea: "", solution: "" }));
    expect(none.issues.find((i) => i.field === "strategy")).toBeDefined();

    for (const field of ["strategy", "idea", "solution"]) {
      const r = checkReadiness(readyProject({ strategy: "", idea: "", solution: "", [field]: "content" }));
      expect(r.issues.find((i) => i.field === "strategy")).toBeUndefined();
    }
  });

  it("aligns the results warning with the public outcome chapter (results/mainResult/outcomeNarrative)", () => {
    const none = checkReadiness(readyProject({ results: "", mainResult: "", outcomeNarrative: "" }));
    expect(none.issues.find((i) => i.field === "results")).toBeDefined();

    for (const field of ["results", "mainResult", "outcomeNarrative"]) {
      const r = checkReadiness(readyProject({ results: "", mainResult: "", outcomeNarrative: "", [field]: "content" }));
      expect(r.issues.find((i) => i.field === "results")).toBeUndefined();
    }
  });

  it("homepage visibility is decoupled from the publish gate: featured without case study media still publishes", () => {
    const result = checkReadiness(readyProject({ featured: true, caseStudyMedia: [] }));
    expect(result.isPublishReady).toBe(true);
    expect(result.issues.find((i) => i.severity === "blocking" && i.field === "caseStudyMedia")).toBeUndefined();
  });

  it("featured never re-blocks on the universal thumbnail requirement (single required thumbnail check)", () => {
    const hasThumb = checkReadiness(readyProject({ featured: true }));
    expect(hasThumb.isPublishReady).toBe(true);

    const missingThumb = checkReadiness(readyProject({ featured: true, image: "" }));
    const blockingThumbs = missingThumb.issues.filter(
      (i) => i.severity === "blocking" && i.field === "image"
    );
    expect(missingThumb.isPublishReady).toBe(false);
    expect(blockingThumbs.length).toBe(1);
  });

  it("keeps homepage quality suggestions as non-blocking recommendations", () => {
    const bare = checkReadiness(readyProject({ featured: true, caseStudyMedia: [], gallery: [] }));
    const mediaWarnings = bare.issues.filter(
      (i) => i.severity === "warning" && (i.field === "caseStudyMedia" || i.field === "featured")
    );
    expect(mediaWarnings.length).toBeGreaterThan(0);
    expect(bare.isPublishReady).toBe(true);
  });
});