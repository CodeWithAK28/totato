import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { DefaultCover } from "@/components/recordings/default-cover";
import { requireUser } from "@/lib/auth/dal";
import { listMyRecordings } from "@/lib/recordings/queries";
import { formatDuration } from "@/lib/recordings/file-types";

export const metadata: Metadata = { title: "Dashboard" };

const uploadButtonClass =
  "inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover";

/**
 * Phase 5 version: upload entry point + a simple list.
 * Cover thumbnails, preview, edit, delete and QR download arrive in Phases 6–7.
 */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, params, recordings] = await Promise.all([requireUser(), searchParams, listMyRecordings()]);

  return (
    <div className="flex flex-col gap-6">
      {params.password_updated && <Alert tone="success">Your password has been updated.</Alert>}
      {params.uploaded && <Alert tone="success">Your recording has been saved.</Alert>}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Welcome back</h1>
          <p className="mt-1 text-muted">Signed in as {user.email}</p>
        </div>
        {recordings.length > 0 && (
          <Link href="/upload" className={uploadButtonClass}>
            Upload new recording
          </Link>
        )}
      </div>

      {recordings.length === 0 ? (
        <section className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div>
            <p className="text-lg font-medium">No recordings yet.</p>
            <p className="mx-auto mt-1 max-w-md text-muted">
              Upload your first audio recording and turn it into a QR gift.
            </p>
          </div>
          <Link href="/upload" className={uploadButtonClass}>
            Upload new recording
          </Link>
        </section>
      ) : (
        <ul className="grid gap-3">
          {recordings.map((recording) => (
            <li key={recording.id} className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-3">
              <DefaultCover className="size-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{recording.title}</p>
                <p className="text-sm text-muted">
                  {new Date(recording.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  {recording.durationSeconds !== null && ` · ${formatDuration(recording.durationSeconds)}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
