import type { Entry, SourceRegistry } from "@/lib/db/schema";

import { parseDycdSyepSnapshot } from "./adapters/dycd-syep";
import {
  captureAndStoreSource,
  type CaptureOptions,
  type IntelligenceDb,
} from "./capture";
import { createCandidateFromSnapshot, type SnapshotAdapter } from "./ingest";

const adapters: Record<string, SnapshotAdapter> = {
  "dycd-syep": parseDycdSyepSnapshot,
};

/**
 * Runs the deterministic capture-to-candidate slice for a curator-registered
 * source. Matching remains explicit: callers must supply the Entry selected by
 * deterministic matching or curator review rather than accepting a fuzzy hit.
 */
export async function captureSourceCandidate(
  db: IntelligenceDb,
  source: SourceRegistry,
  matchedEntry: Entry | null,
  options: CaptureOptions = {},
) {
  const adapter = adapters[source.adapterKey];
  if (!adapter) {
    throw new Error(`No adapter is registered for ${source.adapterKey}.`);
  }

  const snapshot = await captureAndStoreSource(db, source, options);
  if (snapshot.fetchStatus !== "captured") {
    return { snapshot, candidate: null } as const;
  }

  const candidate = await createCandidateFromSnapshot(
    db,
    snapshot,
    matchedEntry,
    adapter,
  );
  return { snapshot, candidate } as const;
}
