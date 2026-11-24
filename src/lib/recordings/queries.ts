import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Read-only data for the creator's own pages.
 *
 * All queries use the user-scoped client, so Row Level Security guarantees
 * only their own rows and files can come back — even if a query had a bug.
 * Files are private, so we create short-lived signed links (1 hour) for the
 * covers and audio shown on these pages. They're for the creator's own
 * screens only and are never put in a QR code.
 */

const SIGNED_URL_SECONDS = 60 * 60;

export type RecordingSummary = {
  id: string;
  publicId: string;
  title: string;
  durationSeconds: number | null;
  createdAt: string;
  coverUrl: string | null;
};

export async function listMyRecordings(): Promise<RecordingSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("recordings")
    .select("id, public_id, title, duration_seconds, created_at, cover_path")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (error) throw new Error("Could not load recordings");
  const rows = data ?? [];

  // One request signs every cover at once.
  const coverPaths = rows.map((r) => r.cover_path).filter((p): p is string => Boolean(p));
  const signed = new Map<string, string>();
  if (coverPaths.length) {
    const { data: urls } = await supabase.storage.from("covers").createSignedUrls(coverPaths, SIGNED_URL_SECONDS);
    for (const item of urls ?? []) {
      if (item.path && item.signedUrl && !item.error) signed.set(item.path, item.signedUrl);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    publicId: row.public_id,
    title: row.title,
    durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
    createdAt: row.created_at,
    // If signing fails (storage hiccup), fall back to the default cover rather than erroring.
    coverUrl: row.cover_path ? (signed.get(row.cover_path) ?? null) : null,
  }));
}

export type RecordingForEdit = {
  id: string;
  publicId: string;
  title: string;
  description: string | null;
  personalLetter: string | null;
  durationSeconds: number | null;
  audioSizeBytes: number | null;
  createdAt: string;
  updatedAt: string;
  hasCover: boolean;
  coverUrl: string | null;
  audioUrl: string | null;
};

/** One of the user's recordings, or null if it doesn't exist or isn't theirs. */
export async function getMyRecording(recordingId: string): Promise<RecordingForEdit | null> {
  if (!z.uuid().safeParse(recordingId).success) return null;

  const supabase = await createSupabaseServerClient();
  const { data: row, error } = await supabase
    .from("recordings")
    .select(
      "id, public_id, title, description, personal_letter, duration_seconds, audio_size_bytes, created_at, updated_at, audio_path, cover_path",
    )
    .eq("id", recordingId)
    .eq("status", "published")
    .maybeSingle();

  if (error) throw new Error("Could not load recording");
  if (!row) return null;

  const [audio, cover] = await Promise.all([
    supabase.storage.from("audio").createSignedUrl(row.audio_path, SIGNED_URL_SECONDS),
    row.cover_path
      ? supabase.storage.from("covers").createSignedUrl(row.cover_path, SIGNED_URL_SECONDS)
      : Promise.resolve(null),
  ]);

  return {
    id: row.id,
    publicId: row.public_id,
    title: row.title,
    description: row.description,
    personalLetter: row.personal_letter,
    durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
    audioSizeBytes: row.audio_size_bytes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    hasCover: Boolean(row.cover_path),
    coverUrl: cover?.data?.signedUrl ?? null,
    audioUrl: audio.data?.signedUrl ?? null,
  };
}
