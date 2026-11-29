import type { BoroughCategoryMatrix } from "@/lib/comparison/aggregate";

/**
 * Accessible Borough × Category count table (Requirement 3.1).
 *
 * This is the authoritative, keyboard-navigable text representation of the
 * comparison — the chart is a visual echo of exactly these numbers. Row and
 * column headers use `scope`, a `<caption>` describes the table, and row/column
 * totals are plain sums (no scores). Every cell is a count of currently
 * cataloged public entries.
 */
export function ComparisonTable({ matrix }: { matrix: BoroughCategoryMatrix }) {
  const { boroughs, categories, counts, boroughTotals, categoryTotals, total } =
    matrix;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">
          Number of currently cataloged programs in each New York City borough,
          broken down by category. Values are plain counts of listed programs,
          not a score or ranking.
        </caption>
        <thead>
          <tr className="border-b border-gray-300">
            <th scope="col" className="py-2 pr-4 font-semibold text-gray-900">
              Borough
            </th>
            {categories.map((category) => (
              <th
                key={category}
                scope="col"
                className="px-2 py-2 text-right font-semibold text-gray-900"
              >
                {category}
              </th>
            ))}
            <th
              scope="col"
              className="px-2 py-2 text-right font-semibold text-gray-900"
            >
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {boroughs.map((borough) => (
            <tr key={borough} className="border-b border-gray-200">
              <th scope="row" className="py-2 pr-4 font-normal text-gray-900">
                {borough}
              </th>
              {categories.map((category) => (
                <td
                  key={category}
                  className="px-2 py-2 text-right tabular-nums text-gray-800"
                >
                  {counts[borough][category]}
                </td>
              ))}
              <td className="px-2 py-2 text-right font-semibold tabular-nums text-gray-900">
                {boroughTotals[borough]}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-gray-300">
            <th scope="row" className="py-2 pr-4 font-semibold text-gray-900">
              Total
            </th>
            {categories.map((category) => (
              <td
                key={category}
                className="px-2 py-2 text-right font-semibold tabular-nums text-gray-900"
              >
                {categoryTotals[category]}
              </td>
            ))}
            <td className="px-2 py-2 text-right font-semibold tabular-nums text-gray-900">
              {total}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
