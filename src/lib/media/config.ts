export const mediaConfig = {
  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "",
  uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "",
  isConfigured: !!(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ),
  isUploadConfigured: !!(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME &&
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
  ),
};

export function getMediaUrls(
  publicId: string,
  options?: {
    width?: number;
    height?: number;
    crop?: "fill" | "fit" | "scale" | "thumb";
    quality?: number | "auto";
    format?: "auto" | "jpg" | "png" | "webp";
  },
) {
  if (!publicId || !mediaConfig.cloudName) {
    return { original: "", optimized: "", thumbnail: "" };
  }

  const baseUrl = `https://res.cloudinary.com/${mediaConfig.cloudName}/image/upload`;
  const transforms: string[] = [];

  if (options?.width) transforms.push(`w_${options.width}`);
  if (options?.height) transforms.push(`h_${options.height}`);
  if (options?.crop) transforms.push(`c_${options.crop}`);
  if (options?.quality) transforms.push(`q_${options.quality || "auto"}`);
  if (options?.format) transforms.push(`f_${options.format || "auto"}`);

  const transformString =
    transforms.length > 0 ? transforms.join(",") + "/" : "";

  return {
    original: `${baseUrl}/${publicId}`,
    optimized: `${baseUrl}/${transformString}${publicId}`,
    thumbnail: `${baseUrl}/w_400,h_300,c_fill,q_auto,f_auto/${publicId}`,
  };
}

export function isValidMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("data:")) return true;
  if (url.startsWith("blob:")) return true;

  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export type MediaKind = "image" | "video" | "embed" | "external" | "unknown";

export function isVideoUrl(url: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov)$/i.test(url) || /\/video\/(upload\/)?/i.test(url);
}

export function isImageUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const { hostname, pathname } = parsed;

    if (hostname === "images.unsplash.com") return true;

    if (
      hostname.includes("cloudinary.com") &&
      /\/image\/upload\//i.test(pathname)
    )
      return true;

    if (/\.(jpg|jpeg|png|webp|gif|avif|svg)$/i.test(pathname)) return true;

    return false;
  } catch {
    return (
      /\.(jpg|jpeg|png|webp|gif|avif|svg)(\?|#|$)/i.test(url) ||
      /\/image\/(upload\/)?/i.test(url)
    );
  }
}

export function isEmbedUrl(url: string): boolean {
  if (!url) return false;
  return /instagram\.com|youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|drive\.google\.com/i.test(
    url,
  );
}

export function isGoogleDriveUrl(url: string): boolean {
  if (!url) return false;
  return /drive\.google\.com/i.test(url);
}

export function getMediaProvider(url: string): string | null {
  if (!url) return null;
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "YouTube";
  if (url.includes("vimeo.com")) return "Vimeo";
  if (url.includes("instagram.com")) return "Instagram";
  if (url.includes("tiktok.com")) return "TikTok";
  if (url.includes("drive.google.com")) return "Google Drive";
  if (url.includes("cloudinary.com")) return "Cloudinary";
  return null;
}

export function getEmbeddableVideoUrl(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port &&
      ((parsed.hostname === "www.youtube.com" &&
        /^\/embed\/[\w-]+$/.test(parsed.pathname)) ||
        (parsed.hostname === "player.vimeo.com" &&
          /^\/video\/\d+$/.test(parsed.pathname)))
    )
      return parsed.href;
  } catch {
    /* Existing share-URL conversion below. */
  }
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  // Google Drive /file/d/{id}/view or /file/d/{id}/preview
  const gDriveFile = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (gDriveFile)
    return `https://drive.google.com/file/d/${gDriveFile[1]}/preview`;
  // Google Drive /open?id={id}
  const gDriveOpen = url.match(/drive\.google\.com\/open\?id=([\w-]+)/);
  if (gDriveOpen)
    return `https://drive.google.com/file/d/${gDriveOpen[1]}/preview`;
  // Google Drive /uc?id={id} (direct download)
  const gDriveUc = url.match(/drive\.google\.com\/uc\?id=([\w-]+)/);
  if (gDriveUc) return `https://drive.google.com/file/d/${gDriveUc[1]}/preview`;
  // Generic ?id= fallback
  const gDriveId = url.match(/[?&]id=([\w-]+)/);
  if (gDriveId && url.includes("drive.google.com"))
    return `https://drive.google.com/file/d/${gDriveId[1]}/preview`;
  return null;
}

export function getMediaKind(url: string): MediaKind {
  if (!url) return "unknown";
  if (isVideoUrl(url)) return "video";
  if (isImageUrl(url)) return "image";
  if (isEmbedUrl(url)) {
    if (isGoogleDriveUrl(url)) {
      return getEmbeddableVideoUrl(url) ? "embed" : "external";
    }
    if (/instagram\.com|tiktok\.com/i.test(url)) return "external";
    return "embed";
  }
  return "unknown";
}

export function getVideoThumbnailUrl(url: string): string | null {
  if (!url) return null;
  if (!url.includes("cloudinary.com") || !url.includes("/video/upload/"))
    return null;

  const uploadMarker = "/video/upload/";
  const idx = url.indexOf(uploadMarker);
  if (idx === -1) return null;

  const base = url.slice(0, idx + uploadMarker.length);
  const path = url.slice(idx + uploadMarker.length);
  if (!path) return null;

  const cleanPath = path.replace(/\.[a-zA-Z0-9]+$/, "");
  return `${base}so_0,w_400,h_225,c_fill,q_auto,f_jpg/${cleanPath}.jpg`;
}

export function getPlayableVideoUrl(url: string): string {
  if (!url) return url;

  const sources = getPlayableVideoSources(url);
  return sources[0] || url;
}

export function getPlayableVideoSources(url: string): string[] {
  if (!url) return [url];
  if (!url.includes("cloudinary.com") || !url.includes("/video/upload/"))
    return [url];

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [url];
  }

  // Query parameters may authorize a signed asset and must travel with it.
  if (parsed.search) return [url];

  const uploadMarker = "/video/upload/";
  const idx = parsed.pathname.indexOf(uploadMarker);
  if (idx === -1) return [url];

  const base =
    parsed.origin + parsed.pathname.slice(0, idx + uploadMarker.length);
  const path = parsed.pathname.slice(idx + uploadMarker.length);
  if (!path) return [url];

  const cleanPath = path.replace(/\.[a-zA-Z0-9]+$/, "");

  const codecs = `${base}f_mp4,vc_h264,ac_aac/${cleanPath}.mp4`;
  const optimized = `${base}f_mp4,vc_h264,ac_aac,q_auto/${cleanPath}.mp4`;
  const simple = `${base}f_mp4,q_auto/${cleanPath}.mp4`;

  const seen = new Set<string>();
  const sources: string[] = [];
  // If original is already MP4, try it first (pre-cached by Cloudinary, proper Content-Length).
  // Otherwise transformations first (transcode unsupported browser formats like .mov → .mp4).
  const isNativeMp4 = /\.mp4$/i.test(url);
  const ordered = isNativeMp4
    ? [url, codecs, optimized, simple]
    : [codecs, optimized, simple, url];
  for (const src of ordered) {
    if (!seen.has(src)) {
      sources.push(src);
      seen.add(src);
    }
  }
  return sources;
}

export function getMediaType(
  url: string,
): "image" | "video" | "youtube" | "vimeo" | "unknown" {
  if (!url) return "unknown";

  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  if (url.includes("vimeo.com")) return "vimeo";
  if (
    url.includes("cloudinary.com") ||
    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url)
  )
    return "image";
  if (url.includes("mp4") || url.includes("webm") || url.includes(".mov"))
    return "video";

  return "unknown";
}

export function normalizeMediaUrl(url: string): string {
  if (!url) return "";
  if (!isValidMediaUrl(url)) return "";
  return url;
}

export function isTrustedCloudinaryMp4(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.includes("cloudinary.com") &&
      parsed.pathname.includes("/video/upload/") &&
      parsed.pathname.endsWith(".mp4")
    );
  } catch {
    return false;
  }
}

export const FALLBACK_MEDIA = {
  image: "https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800",
  video: "https://www.youtube.com/embed/dQw4w9WgXcQ",
  thumbnail:
    "https://images.unsplash.com/photo-1536240478700-b869070f9279?w=400",
};
