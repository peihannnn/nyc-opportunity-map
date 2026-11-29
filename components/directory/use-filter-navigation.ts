"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import type { FilterParamKey } from "@/lib/entries/filter-options";

/**
 * Shared URL-param updater for the directory filter UI.
 *
 * Both `FilterBar` and `SearchInput` change exactly one query parameter and
 * push the result to the URL without a full page reload, so this hook
 * centralizes that logic. Setting a param to an empty string removes it (e.g.
 * choosing the "All boroughs" option), which keeps the URL clean and lets the
 * Server Component treat "absent" as "no filter".
 *
 * `router.push` with the updated query string re-runs the directory Server
 * Component (new `searchParams`) and re-renders results, while the client-side
 * navigation avoids a hard reload and preserves scroll/back-button behavior.
 */
export function useFilterNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const setParam = useCallback(
    (key: FilterParamKey, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        params.set(key, trimmed);
      } else {
        params.delete(key);
      }
      const queryString = params.toString();
      router.push(
        queryString.length > 0 ? `${pathname}?${queryString}` : pathname,
      );
    },
    [router, pathname, searchParams],
  );

  return { setParam };
}
