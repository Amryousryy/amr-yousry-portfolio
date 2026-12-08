import { describe, expect, it } from "vitest";
import { getProjectPreviewUrl, getProjectVideo } from "@/lib/projects/project-preview";

describe("project video previews", () => {
  it("selects playable media when the hero is an embedded video", () => {
    expect(getProjectVideo({
      heroVideo: "https://www.youtube.com/watch?v=example",
      media: [{ kind: "video", src: "/clips/project.mp4" }],
    })).toBe("/clips/project.mp4");
  });

  it("supports older projects that only carry case study media", () => {
    expect(getProjectVideo({
      caseStudyMedia: [{ type: "video", src: "/clips/legacy.webm" }],
    })).toBe("/clips/legacy.webm");
    expect(getProjectVideo({ media: [{ kind: "image", src: "/poster.jpg" }] })).toBeUndefined();
  });

  it("requests a bounded silent Cloudinary preview while keeping the full source separate", () => {
    const original = "https://res.cloudinary.com/studio/video/upload/v123/film.mp4";
    expect(getProjectPreviewUrl(original)).toBe("https://res.cloudinary.com/studio/video/upload/so_0,du_8,w_720,c_limit,q_auto,f_mp4,vc_h264,ac_none/v123/film.mp4");
    expect(getProjectVideo({ heroVideo: original })).toBe(original);
  });

  it("preserves local and authenticated direct video URLs", () => {
    expect(getProjectPreviewUrl("/clips/local.mp4")).toBe("/clips/local.mp4");
    const authenticated = "https://res.cloudinary.com/studio/video/upload/v123/film.mp4?token=example";
    expect(getProjectPreviewUrl(authenticated)).toBe(authenticated);
  });
});
