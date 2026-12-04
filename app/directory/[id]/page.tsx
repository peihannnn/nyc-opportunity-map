import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EntryDetail } from "@/components/directory/EntryDetail";
import { getEntryById } from "@/lib/entries/server-queries";

/**
 * Public Entry detail page (`/directory/[id]`).
 *
 * A Server Component that fetches ONE public entry by id via the protected
 * `getEntryById` wrapper. The query layer applies the non-negotiable public
 * visibility rule (`hidden = false AND retired = false`), so a hidden, retired,
 * or non-existent id yields `null` and this page calls `notFound()` — a hidden
 * or retired entry is indistinguishable from a missing one, never revealing
 * that it exists.
 *
 * ISR: `revalidate = 86400` regenerates a cached page at most once every 24
 * hours, so curator edits (e.g. a new verification date) surface without a
 * rebuild while keeping the page static and fast (Requirement 9.1).
 */

// 24-hour Incremental Static Regeneration.
export const revalidate = 86400;

/**
 * Only pages present at build time are prerendered; any other id is rendered
 * on demand on first request and then cached under the ISR window.
 */
export const dynamicParams = true;

type PageProps = {
  // Next.js 15: params is a Promise.
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const entry = await getEntryById(id);
  if (entry === null) {
    return { title: "Program not found — NYC Opportunity Map" };
  }
  return {
    title: `${entry.programName} — NYC Opportunity Map`,
    description: entry.description.slice(0, 160),
  };
}

export default async function EntryDetailPage({ params }: PageProps) {
  const { id } = await params;
  const entry = await getEntryById(id);

  if (entry === null) {
    notFound();
  }

  return (
    <main>
      <EntryDetail entry={entry} />
    </main>
  );
}
