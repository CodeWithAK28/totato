import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AudioEditor } from "@/components/recordings/audio-editor";
import { CoverEditor } from "@/components/recordings/cover-editor";
import { DeleteRecordingButton } from "@/components/recordings/delete-recording-button";
import { EditDetailsForm } from "@/components/recordings/edit-details-form";
import { SharePanel } from "@/components/recordings/share-panel";
import { Alert } from "@/components/ui/alert";
import { requireUser } from "@/lib/auth/dal";
import { getMyRecording } from "@/lib/recordings/queries";
import { getListenUrl, isDevelopmentSiteUrl } from "@/lib/qr/listen-url";
import { generateQrSvgDataUrl } from "@/lib/qr/qr-code";

/** Builds the share panel data; null if the site URL is misconfigured on production. */
async function shareData(publicId: string) {
  try {
    const listenUrl = getListenUrl(publicId);
    return { listenUrl, qrPreviewDataUrl: await generateQrSvgDataUrl(listenUrl) };
  } catch (err) {
    console.error("[qr] cannot build share link", err instanceof Error ? err.message : err);
    return null;
  }
}

export const metadata: Metadata = { title: "Edit recording" };

export default async function EditRecordingPage({ params, searchParams }: PageProps<"/recordings/[id]/edit">) {
  await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);

  // Returns null for a recording that doesn't exist OR belongs to someone
  // else — both show the same 404, so nobody can probe for other users' IDs.
  const recording = await getMyRecording(id);
  if (!recording) notFound();
  const share = await shareData(recording.publicId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      {query.created && (
        <Alert tone="success">
          Your recording is ready! Download its QR code below and print it on your gift.
        </Alert>
      )}
      <div>
        <Link href="/dashboard" className="text-sm text-muted underline-offset-4 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight break-words sm:text-3xl">{recording.title}</h1>
        <p className="mt-1 text-sm text-muted">
          Added {new Date(recording.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
          {/* Saving the upload itself touches updated_at, so only count edits made later. */}
          {new Date(recording.updatedAt).getTime() - new Date(recording.createdAt).getTime() > 60_000 &&
            ` · last edited ${new Date(recording.updatedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}`}
        </p>
      </div>

      <Section title="QR code & link">
        {share ? (
          <SharePanel
            recordingId={recording.id}
            listenUrl={share.listenUrl}
            qrPreviewDataUrl={share.qrPreviewDataUrl}
            isDevelopmentUrl={isDevelopmentSiteUrl()}
          />
        ) : (
          <Alert tone="error">
            QR codes are temporarily unavailable because the site address isn&apos;t configured correctly. Your
            recording is safe — please try again later.
          </Alert>
        )}
      </Section>

      <Section title="Recording">
        <AudioEditor
          recordingId={recording.id}
          audioUrl={recording.audioUrl}
          durationSeconds={recording.durationSeconds}
          sizeBytes={recording.audioSizeBytes}
        />
      </Section>

      <Section title="Cover image">
        <CoverEditor
          recordingId={recording.id}
          coverUrl={recording.coverUrl}
          hasCover={recording.hasCover}
          title={recording.title}
        />
      </Section>

      <Section title="Details">
        <EditDetailsForm
          recordingId={recording.id}
          title={recording.title}
          description={recording.description}
          personalLetter={recording.personalLetter}
        />
      </Section>

      <Section title="Delete recording" tone="danger">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            Permanently removes this recording. Its QR code will show a “recording unavailable” page.
          </p>
          <DeleteRecordingButton
            recordingId={recording.id}
            title={recording.title}
            redirectTo="/dashboard?deleted=1"
            className="self-start border border-danger/40"
          />
        </div>
      </Section>
    </div>
  );
}

function Section({ title, tone, children }: { title: string; tone?: "danger"; children: React.ReactNode }) {
  return (
    <section
      className={`flex flex-col gap-4 rounded-2xl border bg-surface p-5 sm:p-6 ${tone === "danger" ? "border-danger/30" : "border-border"}`}
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
