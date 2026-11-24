import { Alert } from "@/components/ui/alert";
import { CopyLinkButton } from "./copy-link-button";

/**
 * QR code + link for one recording (server component).
 * The preview is an SVG drawn on the server; the download is a print-quality PNG.
 */
export function SharePanel({
  recordingId,
  listenUrl,
  qrPreviewDataUrl,
  isDevelopmentUrl,
}: {
  recordingId: string;
  listenUrl: string;
  qrPreviewDataUrl: string;
  isDevelopmentUrl: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      {/* White card around the code so it scans well even in dark mode. */}
      <div className="w-44 shrink-0 self-center rounded-2xl bg-white p-2 shadow-sm sm:self-start">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
        <img src={qrPreviewDataUrl} alt="QR code for this recording" width={160} height={160} className="size-40" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {isDevelopmentUrl && (
          <Alert tone="info">
            <strong>Development QR code — don&apos;t print this one.</strong> It points to{" "}
            <code className="break-all">{new URL(listenUrl).origin}</code>, a temporary testing address that will stop
            working. QR codes made on the live site will use your permanent domain.
          </Alert>
        )}

        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">Listening link</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm break-all">
              {listenUrl}
            </code>
            <CopyLinkButton url={listenUrl} />
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={`/api/recordings/${recordingId}/qr`}
            download
            className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            Download QR code (PNG)
          </a>
          <a
            href={new URL(listenUrl).pathname}
            target="_blank"
            rel="noopener"
            className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-background"
          >
            Preview listening page ↗
          </a>
        </div>

        <p className="text-sm text-muted">
          Print it on a card, frame or gift. Anyone who scans the code or has the link can listen — no account needed.
          It isn&apos;t password-protected, so share it only with people you want to hear it. The code keeps working
          if you edit the recording, and stops if you delete it.
        </p>
      </div>
    </div>
  );
}
