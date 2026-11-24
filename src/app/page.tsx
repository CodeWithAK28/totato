import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Temporary landing page — the full design comes in Phase 9. */
export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-16 text-center">
      <Logo />
      <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
        Turn your voice and memories into something someone can scan, hear, and keep.
      </h1>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/register"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
        >
          Create a recording
        </Link>
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-6 text-sm font-semibold hover:bg-background"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
