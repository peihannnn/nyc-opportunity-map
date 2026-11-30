import { describe, expect, it, vi } from "vitest";

import { checkSource } from "./check-source";

describe("checkSource", () => {
  it("retries a possible broken link before hiding it", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 410 }));

    const result = await checkSource("https://example.org/program", fetcher);

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      status: "confirmed_broken",
      hidden: true,
      code: 410,
    });
  });

  it("does not retry or hide access-control responses", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 403 }));

    const result = await checkSource("https://example.org/program", fetcher);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      status: "indeterminate_blocked",
      hidden: false,
    });
  });

  it("turns network failures into a non-destructive transient result", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("down"));

    const result = await checkSource("https://example.org/program", fetcher);

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      status: "transient_failure",
      hidden: false,
      code: null,
    });
  });

  it("never fetches a private-network URL", async () => {
    const fetcher = vi.fn<typeof fetch>();

    const result = await checkSource(
      "http://169.254.169.254/latest/meta-data",
      fetcher,
    );

    expect(fetcher).not.toHaveBeenCalled();
    expect(result.status).toBe("transient_failure");
  });
});
