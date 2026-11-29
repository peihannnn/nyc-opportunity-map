import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  hasActiveFilters,
  parseFilters,
} from "./filter-options";

/**
 * Unit tests for URL-param parsing (`parseFilters`) and the small active-filter
 * helpers.
 *
 * The directory is stateless: filters live in the URL, and a hand-edited or
 * stale link must degrade gracefully. These tests pin down that unknown values
 * are dropped (not passed to the query layer), that arrays collapse to their
 * first element, that blank values are ignored, and that `cost=Paid` — valid
 * but absent from the dropdown — is still honored as a deep link.
 */
describe("parseFilters", () => {
  it("returns an empty filter set for no params", () => {
    expect(parseFilters({})).toEqual({});
  });

  it("parses every valid filter dimension", () => {
    const filters = parseFilters({
      q: "mentorship",
      borough: "Brooklyn",
      category: "Learning Programs",
      stage: "High School",
      cost: "Free",
    });
    expect(filters).toEqual({
      q: "mentorship",
      borough: "Brooklyn",
      category: "Learning Programs",
      stage: "High School",
      cost: "Free",
    });
  });

  it("drops unknown enum values instead of passing them through", () => {
    const filters = parseFilters({
      borough: "Atlantis",
      category: "Not A Category",
      stage: "Toddler",
      cost: "Expensive",
    });
    expect(filters).toEqual({});
  });

  it("trims whitespace and treats a blank q as absent", () => {
    expect(parseFilters({ q: "   " })).toEqual({});
    expect(parseFilters({ q: "  robotics  " })).toEqual({ q: "robotics" });
  });

  it("collapses a repeated param to its first value", () => {
    const filters = parseFilters({ borough: ["Queens", "Bronx"] });
    expect(filters).toEqual({ borough: "Queens" });
  });

  it("honors cost=Paid as a deep link even though it is not a dropdown option", () => {
    expect(parseFilters({ cost: "Paid" })).toEqual({ cost: "Paid" });
  });
});

describe("hasActiveFilters / activeFilterCount", () => {
  it("reports no active filters for an empty set", () => {
    expect(hasActiveFilters({})).toBe(false);
    expect(activeFilterCount({})).toBe(0);
  });

  it("counts each active dimension", () => {
    const filters = { q: "x", borough: "Bronx" as const };
    expect(hasActiveFilters(filters)).toBe(true);
    expect(activeFilterCount(filters)).toBe(2);
  });
});
