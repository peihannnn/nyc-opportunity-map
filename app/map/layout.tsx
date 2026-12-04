import type { Metadata } from "next";

/**
 * Metadata for the Map View route. The page itself is a Client Component
 * (it uses `next/dynamic` with `ssr: false`), which cannot export `metadata`,
 * so the title/description live here in the route's layout.
 */
export const metadata: Metadata = {
  title: "Map view — NYC Opportunity Map",
  description:
    "Explore NYC opportunity programs on a map of the five boroughs, with a text alternative and an honest view of coverage.",
};

export default function MapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
