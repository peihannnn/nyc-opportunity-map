"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/directory", label: "Directory" },
  { href: "/map", label: "Map" },
  { href: "/comparison", label: "Compare" },
  { href: "/data-sources", label: "About the data" },
  { href: "/product", label: "Product story" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group inline-flex w-fit items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-lg bg-blue-700 text-sm font-bold text-white shadow-sm transition group-hover:bg-blue-800"
          >
            OM
          </span>
          <span className="font-semibold tracking-tight text-slate-950">
            Opportunity Map
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="max-w-full">
          <ul className="flex max-w-full items-center gap-1 overflow-x-auto text-sm font-medium text-slate-700">
            {NAV_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "inline-flex min-h-11 items-center rounded-md bg-blue-50 px-3 text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        : "inline-flex min-h-11 items-center rounded-md px-3 transition hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
