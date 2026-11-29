import { ExternalLink } from "@/components/directory/ExternalLink";
import { FIVE_BOROUGHS } from "@/lib/map/geo";
import type { CompleteIndicator } from "@/lib/context-indicators/queries";

/**
 * Panel showing Context Indicators alongside the comparison counts
 * (Requirements 3.2–3.4).
 *
 * Only indicators covering ALL five boroughs are passed in (the coverage guard
 * runs in the query layer), so this component simply renders what it is given.
 * Each displayed indicator shows its value per borough plus full source
 * attribution: source organization, a direct source link, and the published /
 * last-updated date (Requirement 3.3).
 *
 * Indicators are shown ONLY to provide scale. They are never combined with the
 * program counts or with each other into any composite index (Requirement 3.5);
 * each indicator stands alone in its own row.
 */
export function ContextIndicatorPanel({
  indicators,
}: {
  indicators: CompleteIndicator[];
}) {
  if (indicators.length === 0) {
    // Honest absence: say why nothing is shown rather than hiding the section.
    return (
      <p className="text-sm text-gray-600">
        No context indicators are shown. An indicator (such as a youth
        population estimate) is displayed only when a credible public value is
        available for all five boroughs, so partial data never creates a
        misleading comparison.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        These indicators are shown only to give a sense of scale. They are not
        combined with the program counts or with each other, and no score or
        ranking is derived from them.
      </p>
      {indicators.map((indicator) => (
        <div
          key={indicator.indicatorId}
          className="rounded-lg border border-gray-200 bg-gray-50 p-4"
        >
          <h3 className="text-base font-semibold text-gray-900">
            {indicator.label}
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                {indicator.label} by borough.
              </caption>
              <thead>
                <tr className="border-b border-gray-300">
                  {FIVE_BOROUGHS.map((borough) => (
                    <th
                      key={borough}
                      scope="col"
                      className="px-2 py-1 text-right font-semibold text-gray-900"
                    >
                      {borough}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {FIVE_BOROUGHS.map((borough) => (
                    <td
                      key={borough}
                      className="px-2 py-1 text-right tabular-nums text-gray-800"
                    >
                      {indicator.valuesByBorough[borough]?.toLocaleString(
                        "en-US",
                      ) ?? "—"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-gray-600">
            Source: {indicator.sourceOrg} &middot;{" "}
            <ExternalLink href={indicator.sourceUrl}>Source page</ExternalLink>{" "}
            &middot; Updated {indicator.publishedAt}
          </p>
        </div>
      ))}
    </div>
  );
}
