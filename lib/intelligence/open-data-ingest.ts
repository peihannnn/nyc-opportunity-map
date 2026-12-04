import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";

import type { SourceRegistry } from "@/lib/db/schema";
import {
  opportunityCandidates,
  sourceRegistry,
  sourceSnapshots,
} from "@/lib/db/schema";
import type { SeedDb } from "@/lib/db/client";
import {
  JOBS_NYC_URL,
  jobsNycRequest,
  normalizeJobsNycRow,
} from "./adapters/jobs-nyc";
import { fetchOpenDataPages, type OpenDataRequest } from "./adapters/open-data";
import {
  SBS_COURSES_URL,
  normalizeSbsCourseRow,
  sbsCoursesRequest,
} from "./adapters/sbs-courses";
import {
  fingerprintSourceCandidate,
  stableStringify,
  type SourceCandidateV2,
} from "./contracts";
import { diffSourceCandidate } from "./diff";

type SourceConfig = {
  name: string;
  adapterKey: SourceCandidateV2["sourceKind"];
  url: string;
  request: OpenDataRequest;
  normalize: (row: Record<string, unknown>) => SourceCandidateV2;
};

const configs: SourceConfig[] = [
  {
    name: "Jobs NYC Postings",
    adapterKey: "jobs-nyc",
    url: JOBS_NYC_URL,
    request: jobsNycRequest,
    normalize: normalizeJobsNycRow,
  },
  {
    name: "SBS Courses/Training Provider Listing",
    adapterKey: "sbs-courses",
    url: SBS_COURSES_URL,
    request: sbsCoursesRequest,
    normalize: normalizeSbsCourseRow,
  },
];

export interface IngestCounts {
  source: string;
  fetched: number;
  new: number;
  changed: number;
  closed: number;
  notConfirmedDeadlines?: number;
  emptyPrerequisites?: number;
  unparseableCost?: number;
  ambiguous?: number;
}

export async function ingestOpenData(db: SeedDb): Promise<IngestCounts[]> {
  const counts: IngestCounts[] = [];
  for (const config of configs) counts.push(await ingestOneSource(db, config));
  return counts;
}

async function ingestOneSource(
  db: SeedDb,
  config: SourceConfig,
): Promise<IngestCounts> {
  const existing = await db
    .select()
    .from(sourceRegistry)
    .where(eq(sourceRegistry.canonicalUrl, config.url))
    .limit(1);
  let source: SourceRegistry;
  if (existing[0]) source = existing[0];
  else {
    const inserted = await db
      .insert(sourceRegistry)
      .values({
        name: config.name,
        adapterKey: config.adapterKey,
        canonicalUrl: config.url,
        reviewCadenceDays: 7,
      })
      .returning();
    if (!inserted[0]) throw new Error(`Could not register ${config.name}.`);
    source = inserted[0];
  }
  if (!source.active)
    throw new Error(`${config.name} is inactive in source_registry.`);
  if (source.adapterKey !== config.adapterKey)
    throw new Error(`${config.name} has a different registered adapter.`);

  // Fetch the entire source before writing any part of this run. A failed page
  // therefore cannot be mistaken for a complete source and close old rows.
  const pages = await fetchOpenDataPages(source, config.request);
  const current = new Map<
    string,
    {
      candidate: SourceCandidateV2;
      page: number;
      row: number;
      variants: Record<string, unknown>[];
    }
  >();
  pages.forEach((page, pageIndex) =>
    page.rows.forEach((row, rowIndex) => {
      const candidate = config.normalize(row);
      const existing = current.get(candidate.sourceKey);
      if (existing) {
        if (
          !existing.variants.some(
            (variant) =>
              stableStringify(variant) === stableStringify(candidate.fields),
          )
        )
          existing.variants.push(candidate.fields);
      } else
        current.set(candidate.sourceKey, {
          candidate,
          page: pageIndex,
          row: rowIndex,
          variants: [candidate.fields],
        });
    }),
  );

  const today = new Date().toISOString().slice(0, 10);
  const result: IngestCounts = {
    source: config.name,
    fetched: pages.reduce((sum, page) => sum + page.rows.length, 0),
    new: 0,
    changed: 0,
    closed: 0,
    ambiguous: 0,
  };
  if (config.adapterKey === "jobs-nyc")
    result.notConfirmedDeadlines = [...current.values()].filter(
      ({ candidate }) => candidate.fields.post_until === "Not confirmed",
    ).length;
  else {
    result.emptyPrerequisites = [...current.values()].filter(
      ({ candidate }) => !candidate.fields.prerequisites,
    ).length;
    result.unparseableCost = [...current.values()].filter(
      ({ candidate }) => candidate.fields.cost === "Not confirmed",
    ).length;
  }

  await db.transaction(async (tx) => {
    const priorRows = await tx
      .select({ data: opportunityCandidates.normalizedData })
      .from(opportunityCandidates)
      .innerJoin(
        sourceSnapshots,
        eq(opportunityCandidates.snapshotId, sourceSnapshots.id),
      )
      .where(
        and(
          eq(sourceSnapshots.sourceId, source.id),
          eq(sourceSnapshots.fetchStatus, "captured"),
        ),
      )
      .orderBy(desc(opportunityCandidates.createdAt));
    const latestRun = priorRows.find(
      (row) =>
        row.data.schemaVersion === 2 && typeof row.data.runId === "string",
    )?.data.runId;
    const previous = new Map<string, SourceCandidateV2>();
    for (const row of priorRows) {
      if (
        row.data.runId !== latestRun ||
        row.data.schemaVersion !== 2 ||
        row.data.closedReason === "no_longer_returned"
      )
        continue;
      const data = row.data as unknown as SourceCandidateV2;
      if (typeof data.sourceKey === "string")
        previous.set(data.sourceKey, {
          schemaVersion: 2,
          sourceKind: data.sourceKind,
          sourceKey: data.sourceKey,
          fields: data.fields,
        });
    }

    const snapshots = [];
    for (const page of pages) {
      const c = page.capture;
      const rows = await tx
        .insert(sourceSnapshots)
        .values({
          sourceId: source.id,
          requestedUrl: c.requestedUrl,
          finalUrl: c.finalUrl,
          httpStatus: c.httpStatus,
          contentType: c.contentType,
          contentHash: c.contentHash,
          snapshotPerFetch: true,
          body: c.body,
          fetchStatus: "captured",
        })
        .returning();
      if (!rows[0]) throw new Error("Snapshot insert failed.");
      snapshots.push(rows[0]);
    }
    const runId = randomUUID();
    for (const {
      candidate: original,
      page,
      row,
      variants,
    } of current.values()) {
      const ambiguous = variants.length > 1;
      const candidate = ambiguous
        ? {
            ...original,
            fields: {
              ambiguous_variants: [...variants].sort((a, b) =>
                stableStringify(a).localeCompare(stableStringify(b)),
              ),
            },
          }
        : original;
      const expired =
        candidate.sourceKind === "jobs-nyc" &&
        typeof candidate.fields.post_until === "string" &&
        candidate.fields.post_until !== "Not confirmed" &&
        candidate.fields.post_until < today;
      const diff = diffSourceCandidate(
        candidate,
        previous.get(candidate.sourceKey) ?? null,
      );
      const classification = ambiguous
        ? "invalid"
        : expired
          ? "closed"
          : diff.classification;
      if (ambiguous) result.ambiguous!++;
      if (classification === "new") result.new++;
      if (classification === "updated") result.changed++;
      if (classification === "closed") result.closed++;
      await tx.insert(opportunityCandidates).values({
        snapshotId: snapshots[page].id,
        classification,
        normalizedFingerprint: fingerprintSourceCandidate(candidate),
        normalizedData: {
          ...candidate,
          runId,
          materialFields: diff.materialFields,
        },
        evidence: evidenceFor(candidate, page, row, pages[page].rows[row]),
        fieldDiff: diff.changes,
        validationErrors: ambiguous
          ? [
              "Multiple source rows share this stable key but disagree on course facts.",
            ]
          : [],
      });
    }
    for (const [key, candidate] of previous) {
      if (current.has(key)) continue;
      result.closed++;
      await tx.insert(opportunityCandidates).values({
        snapshotId: snapshots[0].id,
        classification: "closed",
        normalizedFingerprint: fingerprintSourceCandidate(candidate),
        normalizedData: {
          ...candidate,
          runId,
          closedReason: "no_longer_returned",
        },
        evidence: {},
        fieldDiff: {},
        validationErrors: [],
      });
    }
  });
  return result;
}

function evidenceFor(
  candidate: SourceCandidateV2,
  page: number,
  row: number,
  raw: Record<string, unknown>,
): Record<string, { locator: string; excerpt: string }> {
  const aliases: Record<string, string[]> =
    candidate.sourceKind === "jobs-nyc"
      ? {
          pay: ["salary_range_from", "salary_range_to", "salary_frequency"],
          employment_type: ["full_time_part_time_indicator"],
          residency_text: ["residency_requirement"],
        }
      : {
          organization: ["organization_name"],
          description: ["coursedescription"],
          cost: ["cost_total"],
          financial_aid_text: ["financial_aid_services"],
          address: ["address1"],
          phone: ["phone1"],
        };
  return Object.fromEntries(
    Object.entries(candidate.fields)
      .filter(
        ([field, value]) =>
          field !== "ambiguous_variants" &&
          value !== null &&
          value !== "Not confirmed",
      )
      .map(([field, value]) => [
        field,
        {
          locator: (aliases[field] ?? [field])
            .map((rawField) => `page:${page}:$[${row}].${rawField}`)
            .join(", "),
          excerpt:
            (aliases[field] ?? [field])
              .map((rawField) => String(raw[rawField] ?? ""))
              .join(" | ")
              .slice(0, 300) ||
            (typeof value === "string" ? value : JSON.stringify(value)).slice(
              0,
              300,
            ),
        },
      ]),
  );
}
