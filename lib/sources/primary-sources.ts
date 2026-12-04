import type { SeedRecord } from "@/lib/seed/types";

/**
 * Builds the list of primary data sources shown on the Data Sources page
 * (Requirement 4.3: "listing all primary data sources used").
 *
 * The page is a fully static Server Component and must not hit the database at
 * request time, so the source list is derived from the seed dataset at build
 * time via this pure helper. Keeping the derivation here (rather than inline in
 * the page) makes it unit-testable and keeps the component free of logic.
 *
 * Each Entry carries a Source Record (`source_org_name` + `source_url`). Many
 * entries share the same source organization and page, so this collapses them
 * into one row per distinct (organization, URL) pair, recording the MOST RECENT
 * `last_verified_at` across the entries that cite it (the freshest verification
 * is the most useful date to show), and how many entries reference it.
 */

export interface PrimarySource {
  /** The source organization's name (e.g. "The City University of New York"). */
  organization: string;
  /** The direct URL to the cited source page. */
  url: string;
  /**
   * The most recent `last_verified_at` (ISO date string) among the entries
   * that cite this source. `null` only if no citing entry had a parseable date.
   */
  lastVerified: string | null;
  /** How many seed entries cite this exact (organization, URL) source. */
  entryCount: number;
}

/** Stable key for a distinct source: organization + URL. */
function sourceKey(org: string, url: string): string {
  return `${org}\u0000${url}`;
}

/**
 * Return the later of two ISO date strings, treating an unparseable or absent
 * value as "no date". Used to keep the freshest verification date per source.
 */
function laterIsoDate(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  const aMs = new Date(a).getTime();
  const bMs = new Date(b).getTime();
  if (Number.isNaN(aMs)) return b;
  if (Number.isNaN(bMs)) return a;
  return aMs >= bMs ? a : b;
}

/**
 * Collapse seed records into a deduplicated, sorted list of primary sources.
 *
 * - Deduplicates by (source organization, source URL).
 * - Records the most recent `last_verified_at` seen for each source.
 * - Counts how many entries cite each source.
 * - Sorts by organization name (case-insensitive), then URL, for a stable,
 *   readable order independent of seed-file ordering.
 */
/** The three fields a source row needs; satisfied by seed records and live entries. */
export type SourceCitation = Pick<
  SeedRecord,
  "source_org_name" | "source_url" | "last_verified_at"
>;

/**
 * Per-record NYC Open Data API links (one per job posting) all cite the same
 * dataset; collapse them to the dataset's public page so the list shows one
 * row per source rather than one per posting. Other URLs are unchanged.
 */
export function canonicalSourceUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const match = /^\/resource\/([a-z0-9]{4}-[a-z0-9]{4})\.json$/.exec(
      parsed.pathname,
    );
    if (parsed.hostname === "data.cityofnewyork.us" && match)
      return `https://data.cityofnewyork.us/d/${match[1]}`;
  } catch {
    // Not a URL: leave as is; validation elsewhere rejects it.
  }
  return url;
}

export function buildPrimarySources(
  records: SourceCitation[],
): PrimarySource[] {
  const byKey = new Map<string, PrimarySource>();

  for (const record of records) {
    const organization = record.source_org_name;
    const url = record.source_url;
    const verified = record.last_verified_at ?? null;
    const key = sourceKey(organization, url);

    const existing = byKey.get(key);
    if (existing === undefined) {
      byKey.set(key, {
        organization,
        url,
        lastVerified: verified,
        entryCount: 1,
      });
    } else {
      existing.entryCount += 1;
      existing.lastVerified = laterIsoDate(existing.lastVerified, verified);
    }
  }

  return [...byKey.values()].sort((a, b) => {
    const byOrg = a.organization.localeCompare(b.organization, "en", {
      sensitivity: "base",
    });
    return byOrg !== 0 ? byOrg : a.url.localeCompare(b.url);
  });
}
