import { describe, expect, it } from "vitest";

import {
  COMPARISON_BOROUGHS,
  COMPARISON_CATEGORIES,
  buildBoroughCategoryMatrix,
  type CountableEntry,
} from "./aggregate";

/**
 * Unit tests for the Borough × Category aggregation.
 *
 * These lock in count correctness and the transparency rules: the matrix always
 * spans all five boroughs × five categories (zeros included), totals are plain
 * sums, and entries outside the five boroughs (e.g. Citywide) are surfaced
 * separately rather than forced into a borough row.
 */

function e(borough: string, category: string): CountableEntry {
  return { borough, category };
}

describe("buildBoroughCategoryMatrix", () => {
  it("returns an all-zero full matrix for no entries", () => {
    const m = buildBoroughCategoryMatrix([]);
    expect(m.boroughs).toEqual(COMPARISON_BOROUGHS);
    expect(m.categories).toEqual(COMPARISON_CATEGORIES);
    expect(m.total).toBe(0);
    expect(m.outsideFiveBoroughs).toBe(0);
    for (const b of m.boroughs) {
      expect(m.boroughTotals[b]).toBe(0);
      for (const c of m.categories) {
        expect(m.counts[b][c]).toBe(0);
      }
    }
    for (const c of m.categories) {
      expect(m.categoryTotals[c]).toBe(0);
    }
  });

  it("counts entries into the correct borough/category cell", () => {
    const m = buildBoroughCategoryMatrix([
      e("Brooklyn", "Learning Programs"),
      e("Brooklyn", "Learning Programs"),
      e("Queens", "Mentorship and Networking"),
    ]);
    expect(m.counts.Brooklyn["Learning Programs"]).toBe(2);
    expect(m.counts.Queens["Mentorship and Networking"]).toBe(1);
    expect(m.counts.Bronx["Learning Programs"]).toBe(0);
  });

  it("computes row, column, and grand totals as plain sums", () => {
    const m = buildBoroughCategoryMatrix([
      e("Bronx", "Learning Programs"),
      e("Bronx", "Community Organizations"),
      e("Manhattan", "Learning Programs"),
    ]);
    expect(m.boroughTotals.Bronx).toBe(2);
    expect(m.boroughTotals.Manhattan).toBe(1);
    expect(m.categoryTotals["Learning Programs"]).toBe(2);
    expect(m.categoryTotals["Community Organizations"]).toBe(1);
    expect(m.total).toBe(3);
  });

  it("counts Citywide/unknown boroughs under outsideFiveBoroughs, not a row", () => {
    const m = buildBoroughCategoryMatrix([
      e("Citywide", "Learning Programs"),
      e("Nowhere", "Learning Programs"),
      e("Brooklyn", "Learning Programs"),
    ]);
    expect(m.outsideFiveBoroughs).toBe(2);
    expect(m.total).toBe(1);
    expect(m.boroughTotals.Brooklyn).toBe(1);
  });

  it("does not count an unrecognized category into any cell", () => {
    const m = buildBoroughCategoryMatrix([
      e("Brooklyn", "Not A Category"),
      e("Brooklyn", "Learning Programs"),
    ]);
    // Only the valid-category entry is counted.
    expect(m.total).toBe(1);
    expect(m.boroughTotals.Brooklyn).toBe(1);
    expect(m.counts.Brooklyn["Learning Programs"]).toBe(1);
  });

  it("keeps the grand total equal to the sum of all cells", () => {
    const entries: CountableEntry[] = [
      e("Brooklyn", "Learning Programs"),
      e("Brooklyn", "Scholarships and Financial Aid"),
      e("Queens", "Career-Readiness Programs"),
      e("Staten Island", "Community Organizations"),
      e("Bronx", "Mentorship and Networking"),
    ];
    const m = buildBoroughCategoryMatrix(entries);
    let sum = 0;
    for (const b of m.boroughs) {
      for (const c of m.categories) {
        sum += m.counts[b][c];
      }
    }
    expect(sum).toBe(m.total);
    expect(m.total).toBe(5);
  });
});
