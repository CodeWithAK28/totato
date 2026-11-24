import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Phase 3 version: proves the protected area works.
 * The recordings list, upload button and QR actions arrive in Phases 5–7.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const params = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      {params.password_updated && <Alert tone="success">Your password has been updated.</Alert>}

      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Welcome back</h1>
        <p className="mt-1 text-muted">Signed in as {user.email}</p>
      </div>

      <section className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
        <p className="text-lg font-medium">No recordings yet.</p>
        <p className="mx-auto mt-1 max-w-md text-muted">
          Upload your first audio recording and turn it into a QR gift.
        </p>
      </section>
    </div>
  );
}
