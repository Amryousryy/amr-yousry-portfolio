import type { SVGProps } from "react";

export type ContactIconName = "whatsapp" | "email" | "ig" | "be" | "fb" | "in";

// Official Figma Community libraries: HackerNoon Pixel Icon Library, with
// Pixelarticons WhatsApp Solid. Source revisions and licenses accompany the sprite.
export function ContactPixelIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: ContactIconName }) {
  return (
    <svg viewBox="0 0 24 24" width={48} height={48} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" focusable="false" {...props}>
      <use href={`/icons/contact/pixel-social.svg#${name}`} />
    </svg>
  );
}
