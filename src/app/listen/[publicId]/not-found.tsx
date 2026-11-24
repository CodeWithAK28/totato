/**
 * Shown for deleted recordings, unpublished ones, and links that were typed
 * or scanned incorrectly. Deliberately says the same thing in every case:
 * no technical details, and no hint about whether a recording ever existed.
 */
export default function RecordingUnavailable() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <div
          aria-hidden="true"
          className="grid size-20 place-items-center rounded-full bg-accent/15 text-4xl text-accent"
        >
          ♪
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">This recording isn&apos;t available</h1>
        <p className="text-muted">
          It may have been removed by the person who shared it, or the link may be incomplete. If someone gave
          you this code, you could let them know.
        </p>
      </div>
    </main>
  );
}
