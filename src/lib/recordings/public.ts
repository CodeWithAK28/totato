import "server-only";
import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Data for the PUBLIC listening page (/listen/<public_id>).
 *
 * Listeners have no account, and the `recordings` table gives anonymous
 * visitors no access at all. So this is the ONE place where the server
 * deliberately reads a recording on a visitor's behalf, using the admin client,
 * with strict limits written in code:
 *
 *  - Only looks up by public_id (random, unguessable), never by internal id.
 *  - Only returns PUBLISHED recordings. Pending or deleted → null.
 *  - Only selects the fields the page displays. Never owner_id, email,
 *    internal id, file paths or anything about other recordings.
 *  - Files stay private: we hand out short-lived signed links for just this
 *    recording's audio and cover.
 *
 * Nothing here is cached, so a deleted recording disappears immediately.
 */

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** How long the audio/cover links work. The page refreshes the audio link if it expires mid-visit. */
export const PUBLIC_LINK_SECONDS = 6 * 60 * 60;

export type PublicRecording = {
  title: string;
  description: string | null;
  personalLetter: string | null;
  durationSeconds: number | null;
  coverUrl: string | null;
  audioUrl: string | null; // null = storage hiccup; the page shows a friendly message
};

export function isValidPublicId(publicId: unknown): publicId is string {
  return typeof publicId === "string" && PUBLIC_ID_PATTERN.test(publicId);
}

type Row = {
  title: string;
  description: string | null;
  personal_letter: string | null;
  duration_seconds: number | string | null;
  audio_path: string;
  cover_path: string | null;
};

async function findPublishedRow(publicId: string): Promise<Row | null> {
  if (!isValidPublicId(publicId)) return null;
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("recordings")
    // Explicit column list — adding a column to the table never leaks it here.
    .select("title, description, personal_letter, duration_seconds, audio_path, cover_path")
    .eq("public_id", publicId)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error("Public recording lookup failed");
  return data;
}

/**
 * `cache` = one lookup per request, shared by the page and its <title>
 * metadata. It does NOT cache across requests or visitors.
 */
export const getPublicRecording = cache(async (publicId: string): Promise<PublicRecording | null> => {
  const row = await findPublishedRow(publicId);
  if (!row) return null;

  const admin = createSupabaseAdminClient();
  const [audio, cover] = await Promise.all([
    admin.storage.from("audio").createSignedUrl(row.audio_path, PUBLIC_LINK_SECONDS),
    row.cover_path
      ? admin.storage.from("covers").createSignedUrl(row.cover_path, PUBLIC_LINK_SECONDS)
      : Promise.resolve(null),
  ]);

  return {
    title: row.title,
    description: row.description,
    personalLetter: row.personal_letter,
    durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
    coverUrl: cover?.data?.signedUrl ?? null,
    audioUrl: audio.data?.signedUrl ?? null,
  };
});

/** A fresh audio link, for when a listener's link expires mid-visit. */
export async function getFreshAudioUrl(publicId: string): Promise<string | null> {
  const row = await findPublishedRow(publicId);
  if (!row) return null;
  const { data } = await createSupabaseAdminClient()
    .storage.from("audio")
    .createSignedUrl(row.audio_path, PUBLIC_LINK_SECONDS);
  return data?.signedUrl ?? null;
}
