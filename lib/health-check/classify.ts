export const HEALTH_STATUSES = [
  "ok",
  "confirmed_broken",
  "indeterminate_blocked",
  "indeterminate_rate_limited",
  "transient_failure",
  "transient_server_error",
] as const;

export type HealthStatus = (typeof HEALTH_STATUSES)[number];
export type ProbeResult = number | "timeout";

export interface HealthClassification {
  status: HealthStatus;
  hidden: boolean;
  code: number | null;
}

export function needsRetry(result: ProbeResult): boolean {
  return result === "timeout" || isBroken(result) || isServerError(result);
}

/**
 * Convert two observations into a conservative directory decision.
 *
 * A listing is hidden only after two independent 404/410 responses. Blocking,
 * rate limiting, upstream errors and network failures remain visible so a
 * source website cannot accidentally erase a legitimate opportunity.
 */
export function classifyHealth(
  initial: ProbeResult,
  retry: ProbeResult = initial,
): HealthClassification {
  if (isSuccess(retry)) {
    return { status: "ok", hidden: false, code: numeric(retry) };
  }

  if (initial === 403 || retry === 403) {
    return {
      status: "indeterminate_blocked",
      hidden: false,
      code: retry === 403 ? 403 : numeric(initial),
    };
  }

  if (initial === 429 || retry === 429) {
    return {
      status: "indeterminate_rate_limited",
      hidden: false,
      code: retry === 429 ? 429 : numeric(initial),
    };
  }

  if (isBroken(initial) && isBroken(retry)) {
    return { status: "confirmed_broken", hidden: true, code: numeric(retry) };
  }

  if (initial === "timeout" || retry === "timeout") {
    return { status: "transient_failure", hidden: false, code: numeric(retry) };
  }

  if (isServerError(initial) || isServerError(retry)) {
    return {
      status: "transient_server_error",
      hidden: false,
      code: numeric(retry),
    };
  }

  // Redirects and other uncommon HTTP responses are inconclusive, not broken.
  return { status: "transient_failure", hidden: false, code: numeric(retry) };
}

function isSuccess(result: ProbeResult): boolean {
  return typeof result === "number" && result >= 200 && result < 300;
}

function isBroken(result: ProbeResult): boolean {
  return result === 404 || result === 410;
}

function isServerError(result: ProbeResult): boolean {
  return typeof result === "number" && result >= 500 && result < 600;
}

function numeric(result: ProbeResult): number | null {
  return typeof result === "number" ? result : null;
}
