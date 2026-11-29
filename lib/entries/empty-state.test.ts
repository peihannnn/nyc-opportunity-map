import { describe, expect, it } from "vitest";

import { emptyStateMessage } from "./empty-state";
import type { EntryFilters } from "./queries";

/**
 * Unit tests for the empty-state copy helper (Requirement 1.6).
 *
 * The directory shows this message whenever no entries match. The wording must
 * adapt to what is active so the suggestion is actionable: suggest broadening
 * filters when filters are set, suggest new keywords when only a search is set,
 * and avoid suggesting the removal of filters that aren't present. These tests
 * lock in that branching without needing a DOM renderer.
 */
describe("emptyStateMessage", () => {
  it("explains an empty directory when nothing is active", () => {
    const filters: EntryFilters = {};
    const { title, suggestion } = emptyStateMessage(filters);
    expect(title).toMatch(/no programs/i);
    // Must NOT tell the user to remove filters that don't exist.
    expect(suggestion).not.toMatch(/filter/i);
  });

  it("suggests different keywords when only a search term is active", () => {
    const { title, suggestion } = emptyStateMessage({ q: "robotics" });
    expect(title).toMatch(/search/i);
    expect(suggestion).toMatch(/keyword/i);
  });

  it("suggests broadening filters when only structured filters are active", () => {
    const { title, suggestion } = emptyStateMessage({ borough: "Bronx" });
    expect(title).toMatch(/filter/i);
    expect(suggestion).toMatch(/remov|broad/i);
  });

  it("mentions both search and filters when both are active", () => {
    const { title, suggestion } = emptyStateMessage({
      q: "coding",
      category: "Learning Programs",
    });
    expect(title).toMatch(/search/i);
    expect(title).toMatch(/filter/i);
    expect(suggestion.length).toBeGreaterThan(0);
  });

  it("counts a cost filter as a structured filter", () => {
    const withCost = emptyStateMessage({ cost: "Free" });
    const withBorough = emptyStateMessage({ borough: "Queens" });
    expect(withCost.title).toBe(withBorough.title);
  });
});
