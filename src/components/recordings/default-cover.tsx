/**
 * Shown when a recording has no cover image. Pure CSS — no image to load.
 * The note scales with the box size (container query units), so it looks
 * right as a 56px thumbnail and as a full-width cover.
 */
export function DefaultCover({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`@container grid place-items-center bg-gradient-to-br from-[#f3c9a8] via-[#d97f5a] to-[#8f3a22] text-white ${className}`}
    >
      <span className="text-[45cqw] leading-none drop-shadow-sm">♪</span>
    </div>
  );
}
