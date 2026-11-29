/**
 * An accessible external link.
 *
 * External destinations open in a new tab, so this component:
 *   - sets `rel="noopener noreferrer"` to prevent the opened page from
 *     accessing `window.opener` and to avoid leaking the referrer, and
 *   - appends a visually-hidden "(opens in a new tab)" to the accessible name
 *     so screen-reader users are warned the context will change (WCAG 3.2.5),
 *     alongside a decorative ↗ marker for sighted users.
 *
 * The visible `children` is the human-readable label; `href` is the raw URL.
 */
export function ExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "inline-flex items-center gap-1 font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      }
    >
      <span>{children}</span>
      <span aria-hidden="true">↗</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
