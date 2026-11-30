import {
  classifyHealth,
  needsRetry,
  type HealthClassification,
  type ProbeResult,
} from "./classify";
import { isSafePublicHttpUrl } from "./public-url";

const TIMEOUT_MS = 10_000;

export interface SourceCheckResult extends HealthClassification {
  checkedAt: Date;
  lastOkAt: Date | null;
}

export async function checkSource(
  sourceUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<SourceCheckResult> {
  const checkedAt = new Date();

  if (!isSafePublicHttpUrl(sourceUrl)) {
    return {
      status: "transient_failure",
      hidden: false,
      code: null,
      checkedAt,
      lastOkAt: null,
    };
  }

  const initial = await probe(sourceUrl, fetcher);
  const retry = needsRetry(initial) ? await probe(sourceUrl, fetcher) : initial;
  const classification = classifyHealth(initial, retry);

  return {
    ...classification,
    checkedAt,
    lastOkAt: classification.status === "ok" ? checkedAt : null,
  };
}

async function probe(url: string, fetcher: typeof fetch): Promise<ProbeResult> {
  try {
    const response = await fetcher(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "User-Agent": `OpportunityMap-HealthCheck/1.0 (+${process.env.NEXT_PUBLIC_APP_URL ?? "https://example.com"})`,
      },
    });
    return response.status;
  } catch {
    return "timeout";
  }
}
