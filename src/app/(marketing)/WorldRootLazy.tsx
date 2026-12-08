"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const WorldRoot = dynamic(() => import("@/components/world/WorldRoot"), {
  ssr: false,
  loading: () => null,
});

export default function MarketingWorld() {
  const pathname = usePathname();
  if (pathname === "/" || pathname.startsWith("/projects")) return null;
  return <WorldRoot />;
}
