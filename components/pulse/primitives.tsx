export function SignalBadge({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: "blue" | "cyan" | "amber" | "coral" | "neutral";
}) {
  const tones = {
    blue: "border-blue-200 bg-blue-50 text-blue-900",
    cyan: "border-teal-200 bg-teal-50 text-teal-900",
    amber: "border-amber-300 bg-amber-50 text-amber-950",
    coral: "border-red-200 bg-red-50 text-red-900",
    neutral: "border-slate-200 bg-slate-50 text-slate-800",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function UnknownValue({ value }: { value: string | null | undefined }) {
  const unknown = !value || value === "Not confirmed";
  return (
    <span className={unknown ? "font-medium text-slate-500" : "text-slate-900"}>
      {unknown ? "Not confirmed" : value}
    </span>
  );
}

export function EvidenceLine({ date, source }: { date: Date; source: string }) {
  return (
    <p className="text-xs leading-5 text-slate-500">
      Verified{" "}
      <time dateTime={date.toISOString()}>
        {date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </time>{" "}
      from {source}
    </p>
  );
}

export function DemoDataBanner() {
  return (
    <div
      role="status"
      className="rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
    >
      Demo data — every opportunity and change shown here is synthetic and must
      not be treated as real.
    </div>
  );
}
