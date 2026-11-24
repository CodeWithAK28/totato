import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
      <LogoMark className="size-8" />
      Totato
    </Link>
  );
}

/** The app icon: a music note on the accent colour (same shape as app/icon.svg). */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`grid place-items-center rounded-lg bg-accent text-accent-foreground ${className}`}>
      <svg viewBox="0 0 24 24" className="size-[62%] fill-current">
        <path d="M12 3v10.55A3.96 3.96 0 0 0 10 13c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6Z" />
      </svg>
    </span>
  );
}
