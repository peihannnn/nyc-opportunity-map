import Link from "next/link";

/**
 * Friendly not-found state for the Entry detail route.
 *
 * Rendered whenever `getEntryById` returns `null` — a missing id, or a hidden
 * or retired entry (which are treated as non-existent so their existence is
 * never disclosed). It explains the situation plainly and offers a one-click
 * path back to the directory rather than a bare 404.
 */
export default function EntryNotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <p className="text-sm font-medium text-blue-700">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
        We couldn&rsquo;t find that program
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-gray-600">
        The program you&rsquo;re looking for may have been removed, retired, or
        the link may be incorrect. It&rsquo;s no longer part of the public
        directory.
      </p>
      <Link
        href="/directory"
        className="mt-6 inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        Back to directory
      </Link>
    </main>
  );
}
