import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { uploadLimits } from "@/lib/env/public";
import {
  audioMimeFromFileName,
  coverMimeFromFileName,
  detectAudioMime,
  detectCoverMime,
  MIME_TO_EXTENSION,
} from "./file-types";
import { discardRecording, inspectUploadedFile, type Result, type UploadTarget } from "./upload-service";

/**
 * Changing and deleting existing recordings.
 *
 * Replacing a file NEVER changes the recording's public_id, so a QR code that
 * is already printed keeps working and simply plays the new audio/cover.
 *
 * Replacement is a 3-step process like uploading:
 *   startReplacement  → one-time upload link for a NEW random path
 *   (browser uploads)
 *   finishReplacement → check the real file, point the row at it, delete the old file
 * The old file is only deleted after the row points at the new one, so a
 * failure part-way can never leave a recording without audio.
 */

export type FileKind = "audio" | "cover";

const BUCKET: Record<FileKind, "audio" | "covers"> = { audio: "audio", cover: "covers" };
const GENERIC_ERROR = "We couldn't save that change. Please try again.";

const uuid = z.uuid();

/** A path we issued: "<user>/<recording>/<16 hex>.<ext>" with the right extension. */
function isOurPath(path: unknown, userId: string, recordingId: string, kind: FileKind): path is string {
  if (typeof path !== "string") return false;
  const ext = kind === "audio" ? "(mp3|wav|m4a)" : "(jpg|png|webp)";
  return new RegExp(`^${userId}/${recordingId}/[0-9a-f]{16}\\.${ext}$`).test(path);
}

async function getOwnedRecording(userId: string, recordingId: string) {
  if (!uuid.safeParse(recordingId).success) return null;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("recordings")
    .select("id, status, audio_path, cover_path")
    .eq("id", recordingId)
    .eq("owner_id", userId)
    .eq("status", "published")
    .maybeSingle();
  return data;
}

// ------------------------------------------------------------ replace a file

const replacementRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  durationSeconds: z.number().positive().optional(),
});

export async function startReplacement(
  userId: string,
  recordingId: string,
  kind: FileKind,
  request: z.input<typeof replacementRequestSchema>,
): Promise<Result<UploadTarget>> {
  const parsed = replacementRequestSchema.safeParse(request);
  if (!parsed.success) return { ok: false, error: "Please choose a file." };
  const { fileName, sizeBytes, durationSeconds } = parsed.data;

  const mime = kind === "audio" ? audioMimeFromFileName(fileName) : coverMimeFromFileName(fileName);
  if (!mime) {
    return {
      ok: false,
      error: kind === "audio" ? "Please choose an MP3, WAV or M4A file." : "Please choose a JPEG, PNG or WebP image.",
    };
  }
  const maxBytes = kind === "audio" ? uploadLimits.audioMaxBytes : uploadLimits.coverMaxBytes;
  if (sizeBytes > maxBytes) return { ok: false, error: "That file is too large." };
  if (kind === "audio" && (!durationSeconds || durationSeconds > uploadLimits.audioMaxDurationSeconds + 1)) {
    return { ok: false, error: "That recording is too long." };
  }

  const row = await getOwnedRecording(userId, recordingId);
  if (!row) return { ok: false, error: "We couldn't find that recording." };

  const path = `${userId}/${recordingId}/${randomBytes(8).toString("hex")}.${MIME_TO_EXTENSION[mime]}`;
  const admin = createSupabaseAdminClient();
  const signed = await admin.storage.from(BUCKET[kind]).createSignedUploadUrl(path);
  if (signed.error) return { ok: false, error: "Our file storage is temporarily unavailable. Please try again shortly." };

  return { ok: true, value: { bucket: BUCKET[kind], path, signedUrl: signed.data.signedUrl, contentType: mime } };
}

export async function finishReplacement(
  userId: string,
  recordingId: string,
  kind: FileKind,
  newPath: string,
  durationSeconds?: number,
): Promise<Result<null>> {
  if (!isOurPath(newPath, userId, recordingId, kind)) return { ok: false, error: "Invalid request." };
  if (kind === "audio" && !(typeof durationSeconds === "number" && durationSeconds > 0 && durationSeconds <= uploadLimits.audioMaxDurationSeconds + 1)) {
    return { ok: false, error: "That recording is too long." };
  }

  const row = await getOwnedRecording(userId, recordingId);
  if (!row) return { ok: false, error: "We couldn't find that recording." };

  const admin = createSupabaseAdminClient();
  const bucket = BUCKET[kind];

  const check =
    kind === "audio"
      ? await inspectUploadedFile(bucket, newPath, uploadLimits.audioMaxBytes, detectAudioMime, "audio file")
      : await inspectUploadedFile(bucket, newPath, uploadLimits.coverMaxBytes, detectCoverMime, "cover image");
  if (!check.ok) {
    await admin.storage.from(bucket).remove([newPath]);
    return check;
  }

  const update =
    kind === "audio"
      ? {
          audio_path: newPath,
          audio_mime_type: check.detected,
          audio_size_bytes: check.sizeBytes,
          duration_seconds: Math.round(durationSeconds! * 100) / 100,
        }
      : { cover_path: newPath };

  const { error } = await admin.from("recordings").update(update).eq("id", recordingId).eq("owner_id", userId);
  if (error) {
    await admin.storage.from(bucket).remove([newPath]);
    return { ok: false, error: GENERIC_ERROR };
  }

  // Row now points at the new file; the old one can go.
  const oldPath = kind === "audio" ? row.audio_path : row.cover_path;
  if (oldPath && oldPath !== newPath) await admin.storage.from(bucket).remove([oldPath]);

  return { ok: true, value: null };
}

/** The browser gave up on a replacement upload: remove the half-uploaded file. */
export async function cancelReplacement(userId: string, recordingId: string, kind: FileKind, newPath: string) {
  if (!isOurPath(newPath, userId, recordingId, kind)) return;
  const row = await getOwnedRecording(userId, recordingId);
  if (!row) return;
  // Never delete the file the recording currently uses.
  if (newPath === row.audio_path || newPath === row.cover_path) return;
  await createSupabaseAdminClient().storage.from(BUCKET[kind]).remove([newPath]);
}

export async function removeCover(userId: string, recordingId: string): Promise<Result<null>> {
  const row = await getOwnedRecording(userId, recordingId);
  if (!row) return { ok: false, error: "We couldn't find that recording." };
  if (!row.cover_path) return { ok: true, value: null };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("recordings").update({ cover_path: null }).eq("id", recordingId).eq("owner_id", userId);
  if (error) return { ok: false, error: GENERIC_ERROR };
  await admin.storage.from("covers").remove([row.cover_path]);
  return { ok: true, value: null };
}

// ------------------------------------------------------------ delete

/** Deletes one recording: its files, then its row. Its QR link stops working. */
export async function deleteRecording(userId: string, recordingId: string): Promise<Result<null>> {
  if (!uuid.safeParse(recordingId).success) return { ok: false, error: "We couldn't find that recording." };
  const ok = await discardRecording(userId, recordingId);
  return ok ? { ok: true, value: null } : { ok: false, error: "We couldn't delete that recording. Please try again." };
}

/** Every file path under a folder (recursive). */
async function listAllFiles(bucket: "audio" | "covers", prefix: string): Promise<string[]> {
  const admin = createSupabaseAdminClient();
  const paths: string[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const entry of data ?? []) {
      const full = `${prefix}/${entry.name}`;
      if (entry.id === null) paths.push(...(await listAllFiles(bucket, full)));
      else paths.push(full);
    }
    if (!data || data.length < 1000) break;
    offset += 1000;
  }
  return paths;
}

/**
 * Deletes the user's account completely: every file in both buckets, then
 * the auth user (their recordings are removed automatically by the
 * database's ON DELETE CASCADE). Files go first so nothing is orphaned.
 */
export async function deleteAccount(userId: string): Promise<Result<null>> {
  if (!uuid.safeParse(userId).success) return { ok: false, error: GENERIC_ERROR };
  const admin = createSupabaseAdminClient();
  try {
    for (const bucket of ["audio", "covers"] as const) {
      const paths = await listAllFiles(bucket, userId);
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
        if (error) throw error;
      }
    }
  } catch {
    return { ok: false, error: "We couldn't finish deleting your files, so your account was kept. Please try again." };
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: "We couldn't delete your account. Please try again." };
  return { ok: true, value: null };
}
