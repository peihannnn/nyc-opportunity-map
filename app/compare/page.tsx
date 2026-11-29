import { redirect } from "next/navigation";

import type { RawSearchParams } from "@/lib/entries/filter-options";

/**
 * `/compare` is a convenience alias for the canonical Comparison View at
 * `/comparison`. It permanently redirects, carrying any filter query string
 * through so a deep link like `/compare?borough=Bronx` keeps working.
 */
export const dynamic = "force-dynamic";

export default async function CompareAlias({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(resolved)) {
    if (typeof value === "string") {
      params.set(key, value);
    } else if (Array.isArray(value) && value.length > 0) {
      params.set(key, value[0]);
    }
  }
  const qs = params.toString();
  redirect(qs ? `/comparison?${qs}` : "/comparison");
}
