"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteRecordingAction } from "@/lib/recordings/manage-actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DeleteRecordingButton({
  recordingId,
  title,
  redirectTo,
  className = "",
}: {
  recordingId: string;
  title: string;
  /** Where to go after deleting (e.g. from the edit page back to the dashboard). */
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await deleteRecordingAction(recordingId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`rounded-lg px-3 py-2 text-sm font-medium text-danger transition hover:bg-danger-surface ${className}`}
      >
        Delete
      </button>
      <ConfirmDialog
        open={open}
        title={`Delete “${title}”?`}
        confirmLabel="Delete permanently"
        pendingLabel="Deleting…"
        pending={pending}
        error={error}
        onConfirm={confirm}
        onClose={() => {
          if (!pending) {
            setOpen(false);
            setError(null);
          }
        }}
      >
        <p>
          The recording, its cover and its letter will be removed. Anyone who scans its QR code will see a
          “recording unavailable” page instead. This can&apos;t be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}
