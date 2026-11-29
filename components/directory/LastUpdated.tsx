/**
 * "Data last updated" timestamp (Requirement 9.5).
 *
 * Renders the newest `last_verified_at` across public entries as a
 * machine-readable `<time>` with a human-readable date. When no date is
 * available (empty directory) it renders nothing, since there is no verified
 * data to report.
 */
export function LastUpdated({ date }: { date: Date | null }) {
  if (date === null) {
    return null;
  }

  const formatted = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);

  return (
    <p className="text-sm text-gray-500">
      Data last updated{" "}
      <time dateTime={date.toISOString()} className="font-medium text-gray-700">
        {formatted}
      </time>
    </p>
  );
}
