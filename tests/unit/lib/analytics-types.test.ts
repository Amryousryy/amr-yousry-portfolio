import { describe, it, expect } from "vitest";
import { getProjectSlugFromPath } from "@/lib/analytics-types";

describe("getProjectSlugFromPath", () => {
  it("extracts the slug from a canonical project path", () => {
    expect(getProjectSlugFromPath("/projects/nextgen-fitness-app")).toBe("nextgen-fitness-app");
    expect(getProjectSlugFromPath("/projects/retro-arcade-concept")).toBe("retro-arcade-concept");
    expect(getProjectSlugFromPath("/projects/al-ghazal-egc")).toBe("al-ghazal-egc");
  });

  it("tolerates trailing slashes and query strings", () => {
    expect(getProjectSlugFromPath("/projects/housy-mobile-app/")).toBe("housy-mobile-app");
    expect(getProjectSlugFromPath("/projects/housy-mobile-app?utm_source=x")).toBe("housy-mobile-app");
  });

  it("resolves legacy inbound paths to canonical slugs", () => {
    expect(getProjectSlugFromPath("/projects/al-ghazal-exhibition")).toBe("al-ghazal-egc");
    expect(getProjectSlugFromPath("https://amryousry.com/projects/al-ghazal-exhibition")).toBe("al-ghazal-egc");
  });

  it("returns undefined for non-project paths", () => {
    expect(getProjectSlugFromPath("/")).toBeUndefined();
    expect(getProjectSlugFromPath("/projects")).toBeUndefined();
    expect(getProjectSlugFromPath("/projects/")).toBeUndefined();
    expect(getProjectSlugFromPath("/contact")).toBeUndefined();
    expect(getProjectSlugFromPath("/admin/projects/edit/123")).toBeUndefined();
    expect(getProjectSlugFromPath("/showreel")).toBeUndefined();
  });

  it("returns undefined for malformed or empty input", () => {
    expect(getProjectSlugFromPath("")).toBeUndefined();
    expect(getProjectSlugFromPath("/projects/%E0%A4%A")).toBeUndefined();
  });
});