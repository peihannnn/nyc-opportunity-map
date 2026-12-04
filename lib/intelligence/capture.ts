import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

import {
  sourceSnapshots,
  type SourceRegistry,
  type SourceSnapshot,
} from "@/lib/db/schema";
import { isSafePublicHttpUrl } from "@/lib/health-check/public-url";

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_BYTES = 1_000_000;
const MAX_REDIRECTS = 3;

export type CaptureResult =
  | {
      ok: true;
      requestedUrl: string;
      finalUrl: string;
      httpStatus: number;
      contentType: string;
      contentHash: string;
      body: string;
    }
  | {
      ok: false;
      requestedUrl: string;
      finalUrl: string | null;
      httpStatus: number | null;
      errorCode: string;
    };

export interface CaptureOptions {
  fetcher?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
  /** Open-data pages keep a new immutable snapshot even when bytes repeat. */
  snapshotPerFetch?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IntelligenceDb = PostgresJsDatabase<any>;

export async function captureOfficialSource(
  source: SourceRegistry,
  options: CaptureOptions = {},
): Promise<CaptureResult> {
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const requestedUrl = source.canonicalUrl;
  if (!source.active) {
    return failure(requestedUrl, null, null, "source_inactive");
  }
  if (!isSafePublicHttpUrl(requestedUrl)) {
    return failure(requestedUrl, null, null, "unsafe_url");
  }

  let currentUrl = requestedUrl;
  try {
    for (
      let redirectCount = 0;
      redirectCount <= MAX_REDIRECTS;
      redirectCount++
    ) {
      const response = await fetcher(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Accept: "text/html, application/json;q=0.9, text/plain;q=0.8",
          "User-Agent": `OpportunityMap-SourceCapture/1.0 (+${process.env.NEXT_PUBLIC_APP_URL ?? "https://example.com"})`,
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location)
          return failure(
            requestedUrl,
            currentUrl,
            response.status,
            "redirect_missing_location",
          );
        if (redirectCount === MAX_REDIRECTS)
          return failure(
            requestedUrl,
            currentUrl,
            response.status,
            "too_many_redirects",
          );
        const next = new URL(location, currentUrl).toString();
        if (!isSafePublicHttpUrl(next))
          return failure(
            requestedUrl,
            next,
            response.status,
            "unsafe_redirect",
          );
        currentUrl = next;
        continue;
      }

      if (!response.ok)
        return failure(requestedUrl, currentUrl, response.status, "http_error");
      const contentType =
        response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
      if (
        !new Set(["text/html", "application/json", "text/plain"]).has(
          contentType,
        )
      ) {
        return failure(
          requestedUrl,
          currentUrl,
          response.status,
          "unsupported_content_type",
        );
      }
      const declaredLength = Number(
        response.headers.get("content-length") ?? "0",
      );
      if (declaredLength > maxBytes)
        return failure(
          requestedUrl,
          currentUrl,
          response.status,
          "response_too_large",
        );
      const bytes = await readLimitedBody(response, maxBytes);
      const body = new TextDecoder().decode(bytes);
      return {
        ok: true,
        requestedUrl,
        finalUrl: currentUrl,
        httpStatus: response.status,
        contentType,
        contentHash: createHash("sha256").update(bytes).digest("hex"),
        body,
      };
    }
  } catch (error) {
    const code =
      error instanceof RangeError ? "response_too_large" : "network_failure";
    return failure(requestedUrl, currentUrl, null, code);
  }
  return failure(requestedUrl, currentUrl, null, "network_failure");
}

export async function captureAndStoreSource(
  db: IntelligenceDb,
  source: SourceRegistry,
  options: CaptureOptions = {},
): Promise<SourceSnapshot> {
  const capture = await captureOfficialSource(source, options);
  if (capture.ok) {
    if (!options.snapshotPerFetch) {
      const existing = await db
        .select()
        .from(sourceSnapshots)
        .where(
          and(
            eq(sourceSnapshots.sourceId, source.id),
            eq(sourceSnapshots.contentHash, capture.contentHash),
            eq(sourceSnapshots.snapshotPerFetch, false),
          ),
        )
        .orderBy(desc(sourceSnapshots.capturedAt))
        .limit(1);
      if (existing[0]) return existing[0];
    }
    const inserted = await db
      .insert(sourceSnapshots)
      .values({
        sourceId: source.id,
        requestedUrl: capture.requestedUrl,
        finalUrl: capture.finalUrl,
        httpStatus: capture.httpStatus,
        contentType: capture.contentType,
        contentHash: capture.contentHash,
        snapshotPerFetch: options.snapshotPerFetch === true,
        body: capture.body,
        fetchStatus: "captured",
      })
      .onConflictDoNothing()
      .returning();
    if (inserted[0]) return inserted[0];
    if (!options.snapshotPerFetch) {
      const existing = await db
        .select()
        .from(sourceSnapshots)
        .where(
          and(
            eq(sourceSnapshots.sourceId, source.id),
            eq(sourceSnapshots.contentHash, capture.contentHash),
            eq(sourceSnapshots.snapshotPerFetch, false),
          ),
        )
        .limit(1);
      if (existing[0]) return existing[0];
    }
    throw new Error("Snapshot insert returned no row.");
  }
  const inserted = await db
    .insert(sourceSnapshots)
    .values({
      sourceId: source.id,
      requestedUrl: capture.requestedUrl,
      finalUrl: capture.finalUrl,
      httpStatus: capture.httpStatus,
      fetchStatus: "failed",
      errorCode: capture.errorCode,
    })
    .returning();
  if (!inserted[0]) throw new Error("Failed capture insert returned no row.");
  return inserted[0];
}

async function readLimitedBody(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new RangeError("response exceeds capture limit");
    }
    chunks.push(value);
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

function failure(
  requestedUrl: string,
  finalUrl: string | null,
  httpStatus: number | null,
  errorCode: string,
): CaptureResult {
  return { ok: false, requestedUrl, finalUrl, httpStatus, errorCode };
}
