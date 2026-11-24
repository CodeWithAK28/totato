/** Upload progress. `value` null = indeterminate (e.g. "checking your file…"). */
export function ProgressBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        {value !== null && <span className="tabular-nums text-muted">{value}%</span>}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        className="h-2 overflow-hidden rounded-full bg-border"
      >
        <div
          className={`h-full rounded-full bg-accent transition-[width] duration-300 ${value === null ? "w-1/3 animate-pulse" : ""}`}
          style={value !== null ? { width: `${value}%` } : undefined}
        />
      </div>
    </div>
  );
}
