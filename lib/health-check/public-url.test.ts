import { describe, expect, it } from "vitest";

import { isSafePublicHttpUrl } from "./public-url";

describe("isSafePublicHttpUrl", () => {
  it.each(["https://nyc.gov/program", "http://example.org/path?source=map"])(
    "allows public web URL %s",
    (url) => {
      expect(isSafePublicHttpUrl(url)).toBe(true);
    },
  );

  it.each([
    "not a URL",
    "ftp://example.org/file",
    "http://localhost:3000/admin",
    "http://127.0.0.1/secrets",
    "http://10.0.0.2/internal",
    "http://172.16.1.4/internal",
    "http://192.168.1.8/internal",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/internal",
    "http://[fc00::1]/internal",
    "http://[fe80::1]/internal",
    "https://user:password@example.org",
  ])("rejects unsafe URL %s", (url) => {
    expect(isSafePublicHttpUrl(url)).toBe(false);
  });
});
