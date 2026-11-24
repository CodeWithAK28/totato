/** Placeholder shown instantly while the dashboard loads your recordings. */
export default function DashboardLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true" aria-label="Loading your recordings">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-56 rounded-lg bg-border" />
        <div className="h-4 w-72 max-w-full rounded bg-border/70" />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((key) => (
          <li key={key} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-center gap-4">
              <div className="size-20 shrink-0 rounded-xl bg-border" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-4 w-3/4 rounded bg-border" />
                <div className="h-3 w-1/3 rounded bg-border/70" />
              </div>
            </div>
            <div className="h-9 border-t border-border" />
          </li>
        ))}
      </ul>
    </div>
  );
}
