"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useFilterNavigation } from "./use-filter-navigation";

/**
 * Client Component for the free-text search field (`q`).
 *
 * Typing updates local state immediately (so the field stays responsive) and
 * pushes the `q` param to the URL after a short debounce, so every keystroke
 * does not trigger a navigation/query. Submitting the form (Enter) pushes
 * immediately. The field re-syncs to the URL when `q` changes externally — for
 * example when the empty state's "Clear all filters" link navigates to a bare
 * `/directory`.
 */
const DEBOUNCE_MS = 300;

export function SearchInput() {
  const searchParams = useSearchParams();
  const { setParam } = useFilterNavigation();
  const urlValue = searchParams.get("q") ?? "";

  const [value, setValue] = useState(urlValue);
  // Track the value we last pushed so an external URL change (not caused by our
  // own debounced push) can re-sync the input without fighting the user.
  const lastPushed = useRef(urlValue);

  useEffect(() => {
    if (urlValue !== lastPushed.current) {
      setValue(urlValue);
      lastPushed.current = urlValue;
    }
  }, [urlValue]);

  useEffect(() => {
    if (value === lastPushed.current) {
      return;
    }
    const handle = setTimeout(() => {
      lastPushed.current = value;
      setParam("q", value);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [value, setParam]);

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        lastPushed.current = value;
        setParam("q", value);
      }}
    >
      <label htmlFor="directory-search" className="sr-only">
        Search programs
      </label>
      <input
        id="directory-search"
        type="search"
        inputMode="search"
        placeholder="Search programs by name, description, or tag"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="w-full rounded-md border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
      />
    </form>
  );
}
