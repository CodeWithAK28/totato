import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { uploadLimits } from "@/lib/env/public";
import {
  audioMimeFromFileName,
  coverMimeFromFileName,
  detectAudioMime,
  detectCoverMime,
  MIME_TO_EXTENSION,
} from "./file-types";
import { draftRequestSchema, type DraftRequest } from "./schema";

/**
 * The upload process, in three steps:
 *
 *   1. createDraft   — check the request, save a "pending" row, and hand the
 *                      browser one-time upload links for exact file paths.
 *   2. (browser)     — uploads the files straight to Supabase Storage.
 *   3. finalize      — re-check the REAL uploaded files (size + first bytes),
 *                      then mark the row "published".
 *
 * If anything fails, `discardRecording` removes the row AND its files, so
 * nothing is left half-saved. Pending rows that are never finished (closed tab,
 * lost connection) are swept up by a scheduled cleanup (see cleanupStaleDrafts).
 *
 * Every function takes the signed-in user's id from the server, never from
 * the browser, and only ever touches that user's rows.
 */

/** Abuse guards. Generous for real people, annoying for scripts. */
export const MAX_DRAFTS_PER_HOUR = 10;
export const MAX_RECORDINGS_PER_USER = 100;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type UploadTarget = { bucket: "audio" | "covers"; path: string; signedUrl: string; contentType: string };

export type Draft = {
  recordingId: string;
  audio: UploadTarget;
  cover: UploadTarget | null;
};

const GENERIC_ERROR = "We couldn't save your recording. Please try again.";

function randomFileName(ext: string) {
  return `${randomBytes(8).toString("hex")}.${ext}`;
}

// ---------------------------------------------------------------- step 1

export async function createDraft(userId: string, request: DraftRequest): Promise<Result<Draft>> {
  const parsed = draftRequestSchema.safeParse(request);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const input = parsed.data;

  const audioMime = audioMimeFromFileName(input.audio.fileName);
  if (!audioMime) return { ok: false, error: "Please choose an MP3, WAV or M4A audio file." };

  const coverMime = input.cover ? coverMimeFromFileName(input.cover.fileName) : null;
  if (input.cover && !coverMime) {
    return { ok: false, error: "Please choose a JPEG, PNG or WebP cover image." };
  }

  const admin = createSupabaseAdminClient();

  // Rate limits
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [recent, total] = await Promise.all([
    admin.from("recordings").select("id", { count: "exact", head: true }).eq("owner_id", userId).gte("created_at", hourAgo),
    admin.from("recordings").select("id", { count: "exact", head: true }).eq("owner_id", userId),
  ]);
  if (recent.error || total.error) return { ok: false, error: GENERIC_ERROR };
  if ((recent.count ?? 0) >= MAX_DRAFTS_PER_HOUR) {
    return { ok: false, error: "You've uploaded a lot in the last hour. Please try again a little later." };
  }
  if ((total.count ?? 0) >= MAX_RECORDINGS_PER_USER) {
    return {
      ok: false,
      error: `You've reached the limit of ${MAX_RECORDINGS_PER_USER} recordings. Delete one to upload another.`,
    };
  }

  const recordingId = randomUUID();
  const folder = `${userId}/${recordingId}`;
  const audioPath = `${folder}/${randomFileName(MIME_TO_EXTENSION[audioMime])}`;
  const coverPath = coverMime ? `${folder}/${randomFileName(MIME_TO_EXTENSION[coverMime])}` : null;

  const { error: insertError } = await admin.from("recordings").insert({
    id: recordingId,
    owner_id: userId,
    title: input.title,
    description: input.description,
    personal_letter: input.personalLetter,
    audio_path: audioPath,
    cover_path: coverPath,
    duration_seconds: Math.round(input.audio.durationSeconds * 100) / 100,
    status: "pending",
  });
  if (insertError) return { ok: false, error: GENERIC_ERROR };

  const [audioUpload, coverUpload] = await Promise.all([
    admin.storage.from("audio").createSignedUploadUrl(audioPath),
    coverPath ? admin.storage.from("covers").createSignedUploadUrl(coverPath) : Promise.resolve(null),
  ]);

  if (audioUpload.error || coverUpload?.error) {
    await discardRecording(userId, recordingId);
    return { ok: false, error: "Our file storage is temporarily unavailable. Please try again shortly." };
  }

  return {
    ok: true,
    value: {
      recordingId,
      audio: { bucket: "audio", path: audioPath, signedUrl: audioUpload.data.signedUrl, contentType: audioMime },
      cover:
        coverPath && coverUpload?.data && coverMime
          ? { bucket: "covers", path: coverPath, signedUrl: coverUpload.data.signedUrl, contentType: coverMime }
          : null,
    },
  };
}

// ---------------------------------------------------------------- step 3

type StoredFileCheck = { ok: true; sizeBytes: number; detected: string } | { ok: false; error: string };

/** Reads the real size and first bytes of an uploaded file. */
export async function inspectUploadedFile(
  bucket: "audio" | "covers",
  path: string,
  maxBytes: number,
  detect: (bytes: Uint8Array) => string | null,
  label: string,
): Promise<StoredFileCheck> {
  const admin = createSupabaseAdminClient();

  const info = await admin.storage.from(bucket).info(path);
  if (info.error || !info.data) return { ok: false, error: `Your ${label} didn't finish uploading. Please try again.` };

  const sizeBytes = info.data.size ?? 0;
  if (sizeBytes <= 0) return { ok: false, error: `Your ${label} is empty.` };
  if (sizeBytes > maxBytes) return { ok: false, error: `Your ${label} is too large.` };

  // Download only the first 64 bytes, never the whole file.
  const signed = await admin.storage.from(bucket).createSignedUrl(path, 60);
  if (signed.error) return { ok: false, error: GENERIC_ERROR };
  const response = await fetch(signed.data.signedUrl, { headers: { Range: "bytes=0-63" } });
  if (!response.ok) return { ok: false, error: GENERIC_ERROR };
  const head = new Uint8Array(await response.arrayBuffer()).subarray(0, 64);

  const detected = detect(head);
  if (!detected) {
    return {
      ok: false,
      error:
        label === "audio file"
          ? "That file doesn't look like a valid MP3, WAV or M4A recording."
          : "That cover doesn't look like a valid JPEG, PNG or WebP image.",
    };
  }
  return { ok: true, sizeBytes, detected };
}

export async function finalize(userId: string, recordingId: string): Promise<Result<{ publicId: string }>> {
  const admin = createSupabaseAdminClient();

  const { data: row, error } = await admin
    .from("recordings")
    .select("id, status, public_id, audio_path, cover_path")
    .eq("id", recordingId)
    .eq("owner_id", userId) // ownership check
    .maybeSingle();

  if (error) return { ok: false, error: GENERIC_ERROR };
  if (!row) return { ok: false, error: "We couldn't find that upload. Please start again." };
  if (row.status === "published") return { ok: true, value: { publicId: row.public_id } }; // double submit

  // Check audio and cover at the same time (they're independent).
  const [audio, cover] = await Promise.all([
    inspectUploadedFile("audio", row.audio_path, uploadLimits.audioMaxBytes, detectAudioMime, "audio file"),
    row.cover_path
      ? inspectUploadedFile("covers", row.cover_path, uploadLimits.coverMaxBytes, detectCoverMime, "cover image")
      : Promise.resolve(null),
  ]);
  if (!audio.ok || (cover && !cover.ok)) {
    await discardRecording(userId, recordingId);
    return !audio.ok ? audio : (cover as { ok: false; error: string });
  }

  const { data: updated, error: updateError } = await admin
    .from("recordings")
    .update({
      status: "published",
      audio_mime_type: audio.detected,
      audio_size_bytes: audio.sizeBytes,
    })
    .eq("id", recordingId)
    .eq("owner_id", userId)
    .select("public_id")
    .single();

  if (updateError || !updated) {
    await discardRecording(userId, recordingId);
    return { ok: false, error: GENERIC_ERROR };
  }

  return { ok: true, value: { publicId: updated.public_id } };
}

// ---------------------------------------------------------------- cleanup

/**
 * Deletes a recording's files and row. Files first: if the row went first and
 * file deletion failed, nothing would remember the files existed.
 * Only ever touches rows owned by `userId`.
 */
export async function discardRecording(
  userId: string,
  recordingId: string,
  { onlyPending = false }: { onlyPending?: boolean } = {},
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  let query = admin
    .from("recordings")
    .select("audio_path, cover_path")
    .eq("id", recordingId)
    .eq("owner_id", userId);
  if (onlyPending) query = query.eq("status", "pending");
  const { data: row } = await query.maybeSingle();
  if (!row) return false;

  const audioRemoval = await admin.storage.from("audio").remove([row.audio_path]);
  const coverRemoval = row.cover_path ? await admin.storage.from("covers").remove([row.cover_path]) : null;
  if (audioRemoval.error || coverRemoval?.error) return false; // keep row so cleanup can retry

  const { error } = await admin.from("recordings").delete().eq("id", recordingId).eq("owner_id", userId);
  return !error;
}

/**
 * Removes uploads that were started but never finished (e.g. the tab was
 * closed mid-upload). Meant to run on a schedule; wired up at deployment.
 */
export async function cleanupStaleDrafts(olderThanHours = 24): Promise<number> {
  const admin = createSupabaseAdminClient();
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000).toISOString();
  const { data: stale } = await admin
    .from("recordings")
    .select("id, owner_id")
    .eq("status", "pending")
    .lt("created_at", cutoff)
    .limit(200);

  let removed = 0;
  for (const row of stale ?? []) {
    if (await discardRecording(row.owner_id, row.id)) removed++;
  }
  return removed;
}
