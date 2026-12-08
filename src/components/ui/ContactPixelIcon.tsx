import type { SVGProps } from "react";

export type ContactIconName = "whatsapp" | "email" | "ig" | "be" | "fb" | "in";

function glyph(rows: string[], x: number, y: number) {
  return rows.flatMap((row, dy) => [...row].flatMap((pixel, dx) => pixel === "1" ? [`M${x + dx * 2} ${y + dy * 2}h2v2h-2z`] : [])).join("");
}

// Original icons drawn on a shared 32 × 32 pixel grid, with two-unit strokes.
const paths: Record<ContactIconName, string> = {
  whatsapp: "M10 4h12v2h4v4h2v12h-2v4h-4v2H12v-2H8l-4 2v-8H2V10h2V6h6z M10 6v2H6v4H4v8h2v4h4v2h12v-2h2v-4h2V12h-2V8h-4V6z M10 10h4v6h-2v2h2v2h4v-2h4v4h-2v2h-4v-2h-4v-2h-2v-4H8v-4h2z",
  email: "M4 6h24v2h2v18h-2v2H4v-2H2V8h2z M4 10v14h24V10h-2v2h-2v2h-2v2h-2v2h-8v-2h-2v-2H8v-2H6v-2z M8 8v2h2v2h2v2h2v2h4v-2h2v-2h2v-2h2V8z",
  ig: "M8 4h16v2h4v4h2v14h-2v4h-4v2H8v-2H4v-4H2V10h2V6h4z M8 6v2H6v4H4v10h2v4h4v2h12v-2h4v-4h2V12h-2V8h-4V6z M12 10h8v2h2v2h2v6h-2v2h-2v2h-8v-2h-2v-2H8v-6h2v-2h2z M12 14v6h8v-6z M22 8h4v4h-4z",
  be: glyph(["11110", "10001", "10001", "11110", "10001", "10001", "11110"], 2, 10) + glyph(["01110", "10001", "11111", "10000", "01111"], 18, 14) + "M18 8h10v2H18z",
  fb: glyph(["00111", "01100", "01000", "11111", "01000", "01000", "01000", "01000", "01000", "01000"], 10, 6),
  in: "M4 6h4v4H4z M4 14h4v14H4z M12 14h4v2h2v-2h6v2h2v2h2v10h-4V18h-6v10h-6z",
};

export function ContactPixelIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: ContactIconName }) {
  return <svg viewBox="0 0 32 32" width={32} height={32} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" focusable="false" {...props}><path d={paths[name]} fillRule="evenodd" /></svg>;
}
