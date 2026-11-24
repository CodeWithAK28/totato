"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UploadTarget, Result } from "./upload-service";
import { recordingDetailsSchema } from "./schema";
import {
  cancelReplacement,
  deleteAccount,
  deleteRecording,
  finishReplacement,
  removeCover,
  startReplacement,
  type FileKind,
} from "./manage-service";

/**
 * Server Actions for the dashboard, edit page and settings.
 * Every action re-checks the signed-in user on the server.
 */

const uuid = z.uuid();
const kindSchema = z.enum(["audio", "cover"]);

function refresh(recordingId?: string) {
  revalidatePath("/dashboard");
  if (recordingId) revalidatePath(`/recordings/${recordingId}/edit`);
}

// ---------------------------------------------------------------- details

export type DetailsFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"title" | "description" | "personalLetter", string>>;
};

export async function updateDetailsAction(
  recordingId: string,
  _prev: DetailsFormState,
  formData: FormData,
): Promise<DetailsFormState> {
  await requireUser();
  if (!uuid.safeParse(recordingId).success) return { status: "error", message: "We couldn't find that recording." };

  const parsed = recordingDetailsSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    personalLetter: String(formData.get("personalLetter") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: DetailsFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<DetailsFormState["fieldErrors"]>;
      fieldErrors[key] ??= issue.message;
    }
    return { status: "error", fieldErrors };
  }

  // The user's OWN client: Row Level Security only lets this update succeed
  // on their own recording, and column grants only allow these three fields.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("recordings")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      personal_letter: parsed.data.personalLetter,
    })
    .eq("id", recordingId)
    .select("id");

  if (error) return { status: "error", message: "We couldn't save your changes. Please try again." };
  if (!data?.length) return { status: "error", message: "We couldn't find that recording." };

  refresh(recordingId);
  return { status: "success", message: "Changes saved." };
}

// ---------------------------------------------------------------- files

export async function startReplacementAction(
  recordingId: string,
  kind: FileKind,
  request: { fileName: string; sizeBytes: number; durationSeconds?: number },
): Promise<Result<UploadTarget>> {
  const user = await requireUser();
  if (!kindSchema.safeParse(kind).success) return { ok: false, error: "Invalid request." };
  return startReplacement(user.id, recordingId, kind, request);
}

export async function finishReplacementAction(
  recordingId: string,
  kind: FileKind,
  path: string,
  durationSeconds?: number,
): Promise<Result<null>> {
  const user = await requireUser();
  if (!kindSchema.safeParse(kind).success) return { ok: false, error: "Invalid request." };
  const result = await finishReplacement(user.id, recordingId, kind, path, durationSeconds);
  if (result.ok) refresh(recordingId);
  return result;
}

export async function cancelReplacementAction(recordingId: string, kind: FileKind, path: string): Promise<void> {
  const user = await requireUser();
  if (!kindSchema.safeParse(kind).success) return;
  await cancelReplacement(user.id, recordingId, kind, path);
}

export async function removeCoverAction(recordingId: string): Promise<Result<null>> {
  const user = await requireUser();
  const result = await removeCover(user.id, recordingId);
  if (result.ok) refresh(recordingId);
  return result;
}

// ---------------------------------------------------------------- delete

export async function deleteRecordingAction(recordingId: string): Promise<Result<null>> {
  const user = await requireUser();
  const result = await deleteRecording(user.id, recordingId);
  if (result.ok) refresh();
  return result;
}

export async function deleteAccountAction(confirmEmail: string): Promise<Result<null>> {
  const user = await requireUser();
  if (typeof confirmEmail !== "string" || confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
    return { ok: false, error: "Type your email address exactly to confirm." };
  }

  const result = await deleteAccount(user.id);
  if (!result.ok) return result;

  // Clear this browser's session cookies (the user no longer exists).
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/?account_deleted=1");
}
