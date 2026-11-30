import fc from "fast-check";
import { expect, it } from "vitest";

import { classifyHealth, type ProbeResult } from "./classify";

it("hides an entry if and only if both probes confirm 404/410", () => {
  const probe = fc.oneof(
    fc.integer({ min: 100, max: 599 }),
    fc.constant<ProbeResult>("timeout"),
  );

  fc.assert(
    fc.property(probe, probe, (initial, retry) => {
      const broken = (value: ProbeResult) => value === 404 || value === 410;
      expect(classifyHealth(initial, retry).hidden).toBe(
        broken(initial) && broken(retry),
      );
    }),
  );
});
