import type { Project } from "@/types/project-static";
import { getMediaKind, getPlayableVideoUrl } from "@/lib/media/config";

export function getProjectVideo(project: Pick<Project, "heroVideo" | "media" | "caseStudyMedia">): string | undefined {
  const candidates = [
    project.heroVideo,
    ...(project.media ?? []).filter((item) => item.kind === "video").map((item) => item.src),
    ...(project.caseStudyMedia ?? []).filter((item) => item.type === "video").map((item) => item.src),
  ];
  return candidates.find((source) => source && getMediaKind(source) === "video");
}

export function getProjectPreviewUrl(source: string): string {
  try {
    const url = new URL(source);
    const marker = "/video/upload/";
    if (url.hostname === "res.cloudinary.com" && url.pathname.includes(marker) && !url.search) {
      return source.replace(marker, `${marker}so_0,du_8,w_720,c_limit,q_auto,f_mp4,vc_h264,ac_none/`);
    }
  } catch {
    // Local video files use the same playback path as the full player.
  }
  return getPlayableVideoUrl(source);
}
