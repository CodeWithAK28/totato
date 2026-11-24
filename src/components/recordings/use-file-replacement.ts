"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { publicEnv } from "@/lib/env/public";
import { uploadWithProgress, UploadError } from "@/lib/recordings/browser-files";
import {
  cancelReplacementAction,
  finishReplacementAction,
  startReplacementAction,
} from "@/lib/recordings/manage-actions";

type Kind = "audio" | "cover";

/**
 * Replaces a recording's audio or cover:
 * ask the server for an upload link → upload with progress → server checks
 * the file and switches the recording over. Cleans up if anything fails.
 */
export function useFileReplacement(recordingId: string, kind: Kind) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "uploading" | "finishing">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function replace(blob: Blob, fileName: string, durationSeconds?: number): Promise<boolean> {
    setError(null);
    setSuccess(null);
    if (!navigator.onLine) {
      setError("You seem to be offline. Check your connection and try again.");
      return false;
    }

    setStatus("uploading");
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;
    let path: string | null = null;

    try {
      const start = await startReplacementAction(recordingId, kind, {
        fileName,
        sizeBytes: blob.size,
        durationSeconds,
      });
      if (!start.ok) throw new Error(start.error);
      path = start.value.path;

      await uploadWithProgress(
        start.value.signedUrl,
        blob,
        start.value.contentType,
        publicEnv.supabasePublishableKey,
        (loaded) => setProgress(Math.round((loaded / blob.size) * 100)),
        controller.signal,
      );

      setStatus("finishing");
      const finish = await finishReplacementAction(recordingId, kind, path, durationSeconds);
      path = null; // server owns cleanup from here on
      if (!finish.ok) throw new Error(finish.error);

      setSuccess(kind === "audio" ? "Audio replaced. Your QR code still works." : "Cover updated.");
      router.refresh();
      return true;
    } catch (err) {
      if (path) await cancelReplacementAction(recordingId, kind, path).catch(() => {});
      if (err instanceof UploadError) {
        setError(
          err.kind === "aborted"
            ? "Upload cancelled."
            : err.kind === "network"
              ? "The upload was interrupted. Check your connection and try again."
              : "The file storage refused this upload. Please try again.",
        );
      } else {
        setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
      }
      return false;
    } finally {
      setStatus("idle");
      abortRef.current = null;
    }
  }

  return {
    replace,
    cancel: () => abortRef.current?.abort(),
    busy: status !== "idle",
    status,
    progress,
    error,
    setError,
    success,
  };
}
