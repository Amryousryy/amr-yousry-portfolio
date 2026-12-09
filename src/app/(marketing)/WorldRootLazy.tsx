"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const WorldRoot = dynamic(() => import("@/components/world/WorldRoot"), {
  ssr: false,
  loading: () => null,
});

export default function MarketingWorld() {
  const pathname = usePathname();
  // ISR can prerender the homepage under /index on Vercel. Keep this
  // browser-only layer absent until hydration has resolved the public URL.
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  if (!hydrated || pathname === "/" || pathname.startsWith("/projects")) return null;
  return <WorldRoot />;
}
