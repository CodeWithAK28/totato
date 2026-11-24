"use client";

import { useState } from "react";
import { uploadLimits } from "@/lib/env/public";
import { AUDIO_ACCEPT, audioMimeFromFileName, formatBytes, formatDuration } from "@/lib/recordings/file-types";
import { readAudioDuration } from "@/lib/recordings/browser-files";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { FileDrop } from "./file-drop";
import { useFileReplacement } from "./use-file-replacement";

export function AudioEditor({
  recordingId,
  audioUrl,
  durationSeconds,
  sizeBytes,
}: {
  recordingId: string;
  audioUrl: string | null;
  durationSeconds: number | null;
  sizeBytes: number | null;
}) {
  const replacement = useFileReplacement(recordingId, "audio");
  const [checking, setChecking] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!audioMimeFromFileName(file.name)) return replacement.setError("Please choose an MP3, WAV or M4A file.");
    if (file.size === 0) return replacement.setError("That file is empty.");
    if (file.size > uploadLimits.audioMaxBytes) {
      return replacement.setError(
        `That file is ${formatBytes(file.size)}. The limit is ${formatBytes(uploadLimits.audioMaxBytes)}.`,
      );
    }
    setChecking(true);
    const duration = await readAudioDuration(file);
    setChecking(false);
    if (duration === null) {
      return replacement.setError("We couldn't play that file. Try exporting it as MP3 or M4A.");
    }
    if (duration > uploadLimits.audioMaxDurationSeconds + 1) {
      return replacement.setError(
        `That recording is ${formatDuration(duration)} long. The limit is ${formatDuration(uploadLimits.audioMaxDurationSeconds)}.`,
      );
    }
    await replacement.replace(file, file.name, duration);
  }

  return (
    <div className="flex flex-col gap-4">
      {audioUrl ? (
        <audio controls preload="metadata" src={audioUrl} className="w-full">
          Your browser can&apos;t play this audio.
        </audio>
      ) : (
        <Alert tone="error">We couldn&apos;t load this recording right now. Try refreshing the page.</Alert>
      )}
      <p className="text-sm text-muted">
        {durationSeconds !== null && formatDuration(durationSeconds)}
        {sizeBytes !== null && ` · ${formatBytes(sizeBytes)}`}
      </p>

      {replacement.error && <Alert tone="error">{replacement.error}</Alert>}
      {replacement.success && <Alert tone="success">{replacement.success}</Alert>}

      {replacement.busy ? (
        <div className="flex flex-col gap-3">
          <ProgressBar
            label={replacement.status === "uploading" ? "Uploading new audio" : "Checking your file…"}
            value={replacement.status === "uploading" ? replacement.progress : null}
          />
          {replacement.status === "uploading" && (
            <Button type="button" variant="secondary" onClick={replacement.cancel} className="self-start">
              Cancel upload
            </Button>
          )}
        </div>
      ) : (
        <FileDrop
          id="replace-audio"
          accept={AUDIO_ACCEPT}
          onFile={onFile}
          disabled={checking}
          label={checking ? "Checking file…" : "Replace audio"}
          hint="Your QR code and link stay the same — they'll play the new recording."
        />
      )}
    </div>
  );
}
