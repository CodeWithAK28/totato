"use client";

import { useState, useTransition } from "react";
import { deleteAccountAction } from "@/lib/recordings/manage-actions";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/text-field";

export function DeleteAccount({ email, recordingCount }: { email: string; recordingCount: number }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  function confirm() {
    if (!matches) {
      setError("Type your email address exactly to confirm.");
      return;
    }
    setError(null);
    startTransition(async () => {
      // On success the server redirects away, so we only get here on failure.
      const result = await deleteAccountAction(typed);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center self-start rounded-xl border border-danger/40 px-4 text-sm font-semibold text-danger hover:bg-danger-surface"
      >
        Delete my account
      </button>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        confirmLabel="Delete account and recordings"
        pendingLabel="Deleting…"
        pending={pending}
        error={error}
        onConfirm={confirm}
        onClose={() => {
          if (!pending) {
            setOpen(false);
            setTyped("");
            setError(null);
          }
        }}
      >
        <div className="flex flex-col gap-3">
          <p>
            This permanently deletes your account
            {recordingCount > 0 &&
              ` and all ${recordingCount} ${recordingCount === 1 ? "recording" : "recordings"}, covers and letters`}
            . Every QR code you&apos;ve shared or printed will stop working. This can&apos;t be undone.
          </p>
          <TextField
            label={`Type ${email} to confirm`}
            name="confirmEmail"
            type="email"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={pending}
          />
        </div>
      </ConfirmDialog>
    </>
  );
}
