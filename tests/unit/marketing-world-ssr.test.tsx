import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const route = vi.hoisted(() => ({ pathname: "/index" }));

vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("next/dynamic", () => ({
  default: () => function BrowserWorld() {
    return React.createElement("div", { "data-world": true });
  },
}));

import MarketingWorld from "@/app/(marketing)/WorldRootLazy";

describe("marketing background hydration", () => {
  it.each(["/index", "/", "/contact", "/projects/example"])(
    "keeps browser-only background absent from the server snapshot at %s",
    (pathname) => {
      route.pathname = pathname;
      expect(renderToStaticMarkup(React.createElement(MarketingWorld))).toBe("");
    },
  );
});
