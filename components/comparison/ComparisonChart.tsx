"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Bar chart of Borough × Category counts (Requirement 3.1, 7.6).
 *
 * A Client Component (Recharts renders in the browser). It visualizes exactly
 * the numbers in `ComparisonTable`, which is the authoritative, keyboard-
 * accessible text alternative. Because the table carries all the information,
 * the chart's SVG is marked `aria-hidden` to avoid exposing a confusing,
 * unlabeled graphic tree to screen readers.
 *
 * Color is NOT the sole encoding: each category series is drawn in a distinct
 * color AND distinct text labels (the category names in the legend/axis and the
 * numeric value printed on every bar), so the chart is legible without relying
 * on color perception.
 */

export interface ChartRow {
  /** Borough name (x-axis category). */
  borough: string;
  /** One numeric field per category column. */
  [category: string]: string | number;
}

export interface ComparisonChartProps {
  data: ChartRow[];
  categories: readonly string[];
}

// A colorblind-friendly qualitative palette (Okabe–Ito based). Color is a
// secondary cue only; the legend text and on-bar value labels carry meaning.
const SERIES_COLORS = [
  "#0072B2",
  "#E69F00",
  "#009E73",
  "#CC79A7",
  "#56B4E9",
  "#D55E00",
];

export function ComparisonChart({ data, categories }: ComparisonChartProps) {
  return (
    <div aria-hidden="true" className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="borough" tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {categories.map((category, index) => (
            <Bar
              key={category}
              dataKey={category}
              fill={SERIES_COLORS[index % SERIES_COLORS.length]}
            >
              <LabelList
                dataKey={category}
                position="top"
                style={{ fontSize: 11 }}
                // Hide zero labels to reduce clutter; zeros read clearly in the table.
                formatter={(
                  value: string | number | boolean | null | undefined,
                ) => {
                  const n = typeof value === "number" ? value : Number(value);
                  return Number.isFinite(n) && n > 0 ? String(n) : "";
                }}
              />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
