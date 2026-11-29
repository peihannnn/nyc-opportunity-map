"use client";

import dynamic from "next/dynamic";

/**
 * Map View page (`/map`).
 *
 * The map stack (react-leaflet / Leaflet) touches `window` at import time, so
 * the view is loaded with `next/dynamic({ ssr: false })` to avoid SSR
 * hydration errors (per the design). In Next.js 15, `ssr: false` is only
 * permitted from a Client Component, so this page is a thin client wrapper; a
 * lightweight placeholder renders while the client bundle loads.
 *
 * All data is fetched client-side from the public `/api/entries` endpoint,
 * which runs the protected query layer, so only non-hidden, non-retired
 * entries ever reach the map. Page metadata is defined in the sibling
 * `layout.tsx` (a Client Component cannot export `metadata`).
 */

const MapView = dynamic(
  () => import("@/components/map/MapView").then((m) => m.MapView),
  {
    ssr: false,
    loading: () => (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div
          role="status"
          className="flex h-[60vh] min-h-[360px] w-full items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-600"
        >
          Loading map&hellip;
        </div>
      </main>
    ),
  },
);

export default function MapPage() {
  return <MapView />;
}
