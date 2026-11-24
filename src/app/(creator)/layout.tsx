import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/auth/logout-button";
import { requireUser } from "@/lib/auth/dal";

/**
 * Shell for every private creator page (dashboard, upload, edit, settings).
 * "(creator)" is a route group — it doesn't appear in URLs.
 *
 * requireUser() here is one layer of protection; each page and each
 * Server Action also checks on its own, because layouts are not re-run
 * on every navigation.
 */
export default async function CreatorLayout({ children }: LayoutProps<"/">) {
  await requireUser();

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Logo href="/dashboard" />
          <nav aria-label="Account" className="flex items-center sm:gap-1">
            <Link
              href="/dashboard"
              className="rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap text-muted transition hover:bg-background hover:text-foreground sm:px-3"
            >
              Dashboard
            </Link>
            <Link
              href="/settings"
              className="rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap text-muted transition hover:bg-background hover:text-foreground sm:px-3"
            >
              Settings
            </Link>
            <LogoutButton />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-12">{children}</main>
    </div>
  );
}
