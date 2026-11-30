import { describe, expect, it } from "vitest";

import { classifyHealth, needsRetry } from "./classify";

describe("classifyHealth", () => {
  it("accepts a healthy response without hiding the entry", () => {
    expect(classifyHealth(200)).toEqual({
      status: "ok",
      hidden: false,
      code: 200,
    });
  });

  it.each([
    [404, 404],
    [404, 410],
    [410, 404],
    [410, 410],
  ])("confirms a broken source after %i then %i", (initial, retry) => {
    expect(classifyHealth(initial, retry)).toMatchObject({
      status: "confirmed_broken",
      hidden: true,
    });
  });

  it("does not hide a blocked source", () => {
    expect(classifyHealth(403)).toEqual({
      status: "indeterminate_blocked",
      hidden: false,
      code: 403,
    });
  });

  it("does not hide a rate-limited source", () => {
    expect(classifyHealth(429)).toEqual({
      status: "indeterminate_rate_limited",
      hidden: false,
      code: 429,
    });
  });

  it("keeps upstream failures visible", () => {
    expect(classifyHealth(503, 500)).toMatchObject({
      status: "transient_server_error",
      hidden: false,
    });
    expect(classifyHealth("timeout", "timeout")).toEqual({
      status: "transient_failure",
      hidden: false,
      code: null,
    });
  });

  it("treats a successful retry as recovery", () => {
    expect(classifyHealth(503, 204)).toEqual({
      status: "ok",
      hidden: false,
      code: 204,
    });
  });
});

describe("needsRetry", () => {
  it.each([404, 410, 500, 503, "timeout" as const])("retries %s", (result) =>
    expect(needsRetry(result)).toBe(true),
  );

  it.each([200, 301, 403, 429])("does not retry %s", (result) =>
    expect(needsRetry(result)).toBe(false),
  );
});
