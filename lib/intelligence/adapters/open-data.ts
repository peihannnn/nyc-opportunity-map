import type { SourceRegistry } from "@/lib/db/schema";
import {
  captureOfficialSource,
  type CaptureOptions,
  type CaptureResult,
} from "../capture";

export interface OpenDataPage {
  capture: Extract<CaptureResult, { ok: true }>;
  rows: Record<string, unknown>[];
}

export interface OpenDataRequest {
  select: readonly string[];
  where?: string;
  order: string;
  limit?: number;
}

export async function fetchOpenDataPages(
  source: SourceRegistry,
  request: OpenDataRequest,
  options: CaptureOptions = {},
): Promise<OpenDataPage[]> {
  const limit = request.limit ?? 500;
  const pages: OpenDataPage[] = [];
  for (let offset = 0; ; offset += limit) {
    const url = new URL(source.canonicalUrl);
    url.searchParams.set("$select", request.select.join(","));
    if (request.where) url.searchParams.set("$where", request.where);
    url.searchParams.set("$order", request.order);
    url.searchParams.set("$limit", String(limit));
    url.searchParams.set("$offset", String(offset));
    let capture: CaptureResult | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      capture = await captureOfficialSource(
        { ...source, canonicalUrl: url.toString() },
        {
          ...options,
          timeoutMs: options.timeoutMs ?? 20_000,
          maxBytes: options.maxBytes ?? 8_000_000,
        },
      );
      if (
        capture.ok ||
        !capture.httpStatus ||
        capture.httpStatus < 500 ||
        capture.httpStatus > 599
      )
        break;
      if (attempt < 2)
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
    if (!capture?.ok)
      throw new Error(
        `Open Data capture failed at offset ${offset}: ${capture?.ok === false ? capture.errorCode : "unknown"}`,
      );
    let parsed: unknown;
    try {
      parsed = JSON.parse(capture.body);
    } catch {
      throw new Error(`Open Data returned invalid JSON at offset ${offset}.`);
    }
    if (!Array.isArray(parsed) || !parsed.every(isRecord))
      throw new Error(`Open Data returned invalid rows at offset ${offset}.`);
    pages.push({ capture, rows: parsed });
    if (parsed.length < limit) return pages;
  }
}

export function sourceText(
  row: Record<string, unknown>,
  field: string,
): string | null {
  return typeof row[field] === "string" && row[field].trim()
    ? row[field]
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
