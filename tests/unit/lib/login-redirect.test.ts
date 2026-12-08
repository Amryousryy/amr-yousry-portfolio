import { describe, it, expect } from "vitest";
import { sanitizeCallbackUrl } from "@/app/(marketing)/login/page";

describe("sanitizeCallbackUrl", () => {
  it("allows /admin path", () => {
    expect(sanitizeCallbackUrl("/admin")).toBe("/admin");
  });

  it("allows nested /admin paths", () => {
    expect(sanitizeCallbackUrl("/admin/projects/edit/123")).toBe("/admin/projects/edit/123");
  });

  it("preserves query strings on allowed paths", () => {
    expect(sanitizeCallbackUrl("/admin?tab=settings")).toBe("/admin?tab=settings");
  });

  it("blocks external absolute URLs", () => {
    expect(sanitizeCallbackUrl("https://evil.com")).toBe("/admin");
    expect(sanitizeCallbackUrl("http://evil.com")).toBe("/admin");
  });

  it("blocks protocol-relative URLs", () => {
    expect(sanitizeCallbackUrl("//evil.com")).toBe("/admin");
    expect(sanitizeCallbackUrl("///evil.com")).toBe("/admin");
  });

  it("blocks non-admin paths (defense in depth)", () => {
    expect(sanitizeCallbackUrl("/projects")).toBe("/admin");
    expect(sanitizeCallbackUrl("/contact")).toBe("/admin");
    expect(sanitizeCallbackUrl("/")).toBe("/admin");
  });

  it("blocks empty and null inputs", () => {
    expect(sanitizeCallbackUrl(null)).toBe("/admin");
    expect(sanitizeCallbackUrl("")).toBe("/admin");
    expect(sanitizeCallbackUrl("   ")).toBe("/admin");
  });

  it("blocks javascript: URI scheme", () => {
    expect(sanitizeCallbackUrl("javascript:alert(1)")).toBe("/admin");
  });

  it("blocks encoded protocol attempts", () => {
    expect(sanitizeCallbackUrl("h%74tps://evil.com")).toBe("/admin");
  });
});
