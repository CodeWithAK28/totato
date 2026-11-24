"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadLimits } from "@/lib/env/public";
import { COVER_ACCEPT, coverMimeFromFileName, formatBytes } from "@/lib/recordings/file-types";
import { optimizeCover } from "@/lib/recordings/browser-files";
import { removeCoverAction } from "@/lib/recordings/manage-actions";
import { Alert } from "@/components/ui/alert";
import { ProgressBar } from "@/components/ui/progress-bar";
import { CoverImage } from "./cover-image";
import { FileDrop } from "./file-drop";
import { useFileReplacement } from "./use-file-replacement";

export function CoverEditor({
  recordingId,
  coverUrl,
  hasCover,
  title,
}: {
  recordingId: string;
  coverUrl: string | null;
  hasCover: boolean;
  title: string;
}) {
  const router = useRouter();
  const replacement = useFileReplacement(recordingId, "cover");
  const [preparing, setPreparing] = useState(false);
  const [removing, startRemoving] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!coverMimeFromFileName(file.name)) return replacement.setError("Please choose a JPEG, PNG or WebP image.");
    setPreparing(true);
    const optimized = await optimizeCover(file);
    setPreparing(false);
    if (optimized.blob.size > uploadLimits.coverMaxBytes) {
      return replacement.setError(
        `That image is ${formatBytes(optimized.blob.size)}. The limit is ${formatBytes(uploadLimits.coverMaxBytes)}.`,
      );
    }
    await replacement.replace(optimized.blob, optimized.fileName);
  }

  function remove() {
    setRemoveError(null);
    startRemoving(async () => {
      const result = await removeCoverAction(recordingId);
      if (!result.ok) setRemoveError(result.error);
      else router.refresh();
    });
  }

  const busy = replacement.busy || preparing || removing;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <CoverImage
        src={coverUrl}
        alt={`Cover for ${title}`}
        sizes="160px"
        priority
        className="size-36 shrink-0 rounded-2xl border border-border sm:size-40"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {replacement.error && <Alert tone="error">{replacement.error}</Alert>}
        {removeError && <Alert tone="error">{removeError}</Alert>}
        {replacement.success && <Alert tone="success">{replacement.success}</Alert>}

        {replacement.busy ? (
          <ProgressBar
            label={replacement.status === "uploading" ? "Uploading new cover" : "Checking your image…"}
            value={replacement.status === "uploading" ? replacement.progress : null}
          />
        ) : (
          <FileDrop
            id="replace-cover"
            accept={COVER_ACCEPT}
            onFile={onFile}
            disabled={busy}
            label={preparing ? "Preparing image…" : hasCover ? "Replace image" : "Add a cover image"}
            hint="JPEG, PNG or WebP. We resize it for fast loading on phones."
          />
        )}
        {hasCover && !replacement.busy && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="self-start text-sm font-medium text-muted underline underline-offset-4 hover:text-foreground disabled:opacity-60"
          >
            {removing ? "Removing…" : "Remove image and use the default cover"}
          </button>
        )}
      </div>
    </div>
  );
}
