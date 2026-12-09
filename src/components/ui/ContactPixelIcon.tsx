import type { SVGProps } from "react";

export type ContactIconName = "whatsapp" | "email" | "ig" | "be" | "fb" | "in";

// Pixelarticons (MIT), with a pixel-grid Behance adaptation from Simple Icons
// (CC0). Distribution notices accompany the sprite; no UI credit is required.
export function ContactPixelIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: ContactIconName }) {
  return (
    <svg viewBox="0 0 24 24" width={48} height={48} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" focusable="false" {...props}>
      <use href={`/icons/contact/pixel-social-v2.svg#${name}`} />
    </svg>
  );
}
