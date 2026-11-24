import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-semibold">Account</h2>
        <dl className="mt-4 grid gap-1 text-sm">
          <dt className="text-muted">Email</dt>
          <dd className="font-medium break-all">{user.email}</dd>
        </dl>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="font-semibold">Password</h2>
        <p className="mt-1 text-sm text-muted">
          We&apos;ll email you a secure link to choose a new password.
        </p>
        <Link
          href="/forgot-password"
          className="mt-4 inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-background"
        >
          Change password
        </Link>
      </section>
    </div>
  );
}
