"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import type { DraftRequest } from "./schema";
import { createDraft, discardRecording, finalize, type Draft, type Result } from "./upload-service";

/**
 * Server Actions the upload form calls. Each one looks up the signed-in user
 * on the server (never trusting an id from the browser) and delegates to
 * upload-service.ts, where the actual rules live.
 */

export async function startUploadAction(request: DraftRequest): Promise<Result<Draft>> {
  const user = await requireUser();
  return createDraft(user.id, request);
}

export async function finishUploadAction(recordingId: string): Promise<Result<{ publicId: string }>> {
  const user = await requireUser();
  if (typeof recordingId !== "string") return { ok: false, error: "Invalid request." };
  const result = await finalize(user.id, recordingId);
  if (result.ok) revalidatePath("/dashboard");
  return result;
}

/** Called when the browser's upload fails or is cancelled. Only affects unfinished uploads. */
export async function cancelUploadAction(recordingId: string): Promise<void> {
  const user = await requireUser();
  if (typeof recordingId !== "string") return;
  await discardRecording(user.id, recordingId, { onlyPending: true });
}
