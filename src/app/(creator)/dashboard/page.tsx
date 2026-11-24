import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { CoverImage } from "@/components/recordings/cover-image";
import { DeleteRecordingButton } from "@/components/recordings/delete-recording-button";
import { requireUser } from "@/lib/auth/dal";
import { listMyRecordings } from "@/lib/recordings/queries";
import { formatDuration } from "@/lib/recordings/file-types";

export const metadata: Metadata = { title: "Dashboard" };

const uploadButtonClass =
  "inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover";

const NOTICES: Record<string, string> = {
  uploaded: "Your recording has been saved.",
  deleted: "The recording has been deleted.",
  password_updated: "Your password has been updated.",
};

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const [user, params, recordings] = await Promise.all([requireUser(), searchParams, listMyRecordings()]);
  const notice = Object.keys(NOTICES).find((key) => params[key]);

  return (
    <div className="flex flex-col gap-6">
      {notice && <Alert tone="success">{NOTICES[notice]}</Alert>}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your recordings</h1>
          <p className="mt-1 break-all text-muted">Signed in as {user.email}</p>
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
        <>
          <p className="text-sm text-muted">
            {recordings.length} {recordings.length === 1 ? "recording" : "recordings"}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {recordings.map((recording, index) => (
              <li
                key={recording.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <CoverImage
                    src={recording.coverUrl}
                    alt=""
                    sizes="80px"
                    priority={index < 4}
                    className="size-20 shrink-0 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{recording.title}</p>
                    <p className="text-sm text-muted">
                      {new Date(recording.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                      {recording.durationSeconds !== null && ` · ${formatDuration(recording.durationSeconds)}`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-x-1 border-t border-border pt-2">
                  <a
                    href={`/api/recordings/${recording.id}/qr`}
                    download
                    className="rounded-lg px-2.5 py-2 text-sm font-semibold text-accent transition hover:bg-background"
                    aria-label={`Download QR code for ${recording.title}`}
                  >
                    QR code
                  </a>
                  <a
                    href={`/listen/${recording.publicId}`}
                    target="_blank"
                    rel="noopener"
                    className="mr-auto rounded-lg px-2.5 py-2 text-sm font-medium transition hover:bg-background"
                    aria-label={`Preview the listening page for ${recording.title} (opens in a new tab)`}
                  >
                    Preview
                  </a>
                  <Link
                    href={`/recordings/${recording.id}/edit`}
                    className="rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-background"
                    aria-label={`Edit ${recording.title}`}
                  >
                    Edit &amp; share
                  </Link>
                  <DeleteRecordingButton recordingId={recording.id} title={recording.title} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
