import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn();
const notFoundMock = vi.fn();

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    redirectMock(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  notFound: () => {
    notFoundMock();
    throw new Error("NEXT_NOTFOUND");
  },
}));
vi.mock("@/lib/projects/public-projects", () => ({ getPublicProjectForPreview: vi.fn() }));
vi.mock("@/lib/projects/case-study", () => ({ getRelatedProjectItems: vi.fn() }));
vi.mock("@/components/public/ProjectCaseStudy", () => ({
  ProjectCaseStudy: vi.fn(() => null),
}));
vi.mock("@/components/admin/PreviewBanner", () => ({
  PreviewBanner: vi.fn(() => null),
}));

import { getServerSession } from "next-auth/next";
import { getPublicProjectForPreview } from "@/lib/projects/public-projects";
import { getRelatedProjectItems } from "@/lib/projects/case-study";
import { ProjectCaseStudy } from "@/components/public/ProjectCaseStudy";
import { PreviewBanner } from "@/components/admin/PreviewBanner";
import ProjectPreviewPage, { metadata } from "@/app/(marketing)/preview/project/[id]/page";

const mockSession = vi.mocked(getServerSession);
const mockPreview = vi.mocked(getPublicProjectForPreview);
const mockRelated = vi.mocked(getRelatedProjectItems);
const mockCaseStudy = vi.mocked(ProjectCaseStudy);
const mockBanner = vi.mocked(PreviewBanner);

function makePublicProject(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    slug: "test-slug",
    title: "Test Project",
    client: "",
    category: "design",
    categories: [],
    services: [],
    summary: "Summary",
    thumbnail: "/images/thumb.jpg",
    mainResult: "",
    bannerImage: "/images/banner.jpg",
    problem: "",
    solution: "",
    execution: "",
    detailedResults: [],
    ...overrides,
  } as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  redirectMock.mockClear();
  notFoundMock.mockClear();
  mockSession.mockResolvedValue({ user: { name: "Admin" } } as never);
  mockPreview.mockResolvedValue(makePublicProject() as never);
  mockRelated.mockResolvedValue([] as never);
  mockCaseStudy.mockReturnValue(null as never);
  mockBanner.mockReturnValue(null as never);
});

describe("project draft preview page", () => {
  it("redirects anonymous visitors to /login BEFORE any project fetch", async () => {
    mockSession.mockResolvedValue(null as never);

    await expect(
      ProjectPreviewPage({ params: Promise.resolve({ id: "p1" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(mockPreview).not.toHaveBeenCalled();
    expect(mockCaseStudy).not.toHaveBeenCalled();
  });

  it("renders the shared public case-study component with the fetched project for an authorized session", async () => {
    // Directly invoking the server page yields a React element tree; the mocked
    // component functions are only executed by a real renderer, so we assert on
    // the element structure and props instead.
    const element = (await ProjectPreviewPage({
      params: Promise.resolve({ id: "p1" }),
    })) as unknown as { props: { children: unknown[] } };

    expect(mockPreview).toHaveBeenCalledWith("p1");
    expect(mockRelated).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));

    const [banner, caseStudy] = element.props.children as [
      { type: unknown; props: Record<string, unknown> },
      { type: unknown; props: Record<string, unknown> },
    ];

    expect(banner.type).toBe(PreviewBanner);
    expect(banner.props.message).toContain("Preview");

    expect(caseStudy.type).toBe(ProjectCaseStudy);
    expect(caseStudy.props.project).toMatchObject({ id: "p1", title: "Test Project" });
    expect(caseStudy.props.relatedProjects).toEqual([]);
    // Previewing must not inflate public view counters.
    expect(caseStudy.props.trackView).toBe(false);
  });

  it("calls notFound when the project does not exist", async () => {
    mockPreview.mockResolvedValue(null as never);

    await expect(
      ProjectPreviewPage({ params: Promise.resolve({ id: "missing" }) }),
    ).rejects.toThrow("NEXT_NOTFOUND");

    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("marks the preview non-indexable so drafts are never crawled", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});