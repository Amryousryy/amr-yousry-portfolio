import type { CSSProperties } from "react";

const heights = [2, 1, 3, 2, 4, 2, 1, 3, 2, 1, 2, 4, 3, 2, 1, 3, 1, 2, 4, 2, 3, 1, 2, 3];

export function PixelSectionDivider() {
  return (
    <div className="pixel-section-divider" aria-hidden="true">
      {heights.map((height, index) => (
        <span key={index} style={{ "--pixel-height": height, "--pixel-delay": `${index % 5 * 35}ms` } as CSSProperties} />
      ))}
    </div>
  );
}
