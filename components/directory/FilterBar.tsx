"use client";

import { useSearchParams } from "next/navigation";

import {
  BOROUGH_OPTIONS,
  CATEGORY_OPTIONS,
  COST_FILTER_OPTIONS,
  STAGE_OPTIONS,
  type FilterParamKey,
} from "@/lib/entries/filter-options";

import { useFilterNavigation } from "./use-filter-navigation";

/**
 * Client Component rendering the Borough, Category, Stage, and Cost dropdowns
 * (Requirement 1.4). Each `<select>` reads its current value from the URL and,
 * on change, pushes the updated query string via `useFilterNavigation` so the
 * directory Server Component re-renders without a full reload.
 *
 * The controls are fully labeled (each `<select>` has an associated `<label>`)
 * and reflow from a single column on narrow screens to a row on wider ones, so
 * they remain usable at a 320px viewport (Requirement 8.1, 8.5).
 */

interface SelectFilterProps {
  id: string;
  label: string;
  paramKey: FilterParamKey;
  allLabel: string;
  options: readonly string[];
}

function SelectFilter({
  id,
  label,
  paramKey,
  allLabel,
  options,
}: SelectFilterProps) {
  const searchParams = useSearchParams();
  const { setParam } = useFilterNavigation();
  const current = searchParams.get(paramKey) ?? "";

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
      </label>
      <select
        id={id}
        name={paramKey}
        value={current}
        onChange={(event) => setParam(paramKey, event.target.value)}
        className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FilterBar() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SelectFilter
        id="filter-borough"
        label="Borough"
        paramKey="borough"
        allLabel="All boroughs"
        options={BOROUGH_OPTIONS}
      />
      <SelectFilter
        id="filter-category"
        label="Category"
        paramKey="category"
        allLabel="All categories"
        options={CATEGORY_OPTIONS}
      />
      <SelectFilter
        id="filter-stage"
        label="Stage"
        paramKey="stage"
        allLabel="All stages"
        options={STAGE_OPTIONS}
      />
      <SelectFilter
        id="filter-cost"
        label="Cost"
        paramKey="cost"
        allLabel="Any cost"
        options={COST_FILTER_OPTIONS}
      />
    </div>
  );
}
