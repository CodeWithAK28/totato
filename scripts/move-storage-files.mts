/**
 * One-off: moves existing files from the old layout
 *   <owner_id>/<recording_id>/<name>
 * to the private layout
 *   <storage_key>/<name>
 * and points each recording at its new paths.
 *
 * Run between the two storage-key migrations:
 *   node scripts/move-storage-files.mts
 *
 * Safe to run more than once: recordings already in the new layout are skipped.
 * Uses the secret key from .env.local; prints no secrets or file contents.
 */
import { loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

loadEnvFile(".env.local");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

type Row = { id: string; storage_key: string; audio_path: string; cover_path: string | null };

async function move(bucket: "audio" | "covers", from: string, storageKey: string): Promise<string> {
  if (from.startsWith(`${storageKey}/`)) return from;
  const to = `${storageKey}/${from.split("/").pop()}`;
  const { error } = await admin.storage.from(bucket).move(from, to);
  if (error) {
    // Already moved by an earlier, interrupted run?
    const { data } = await admin.storage.from(bucket).exists(to);
    if (!data) throw new Error(`move failed (${bucket}): ${error.message}`);
  }
  return to;
}

const { data: rows, error } = await admin.from("recordings").select("id, storage_key, audio_path, cover_path");
if (error) throw error;

let moved = 0;
for (const row of rows as Row[]) {
  const audioPath = await move("audio", row.audio_path, row.storage_key);
  const coverPath = row.cover_path ? await move("covers", row.cover_path, row.storage_key) : null;
  if (audioPath === row.audio_path && coverPath === row.cover_path) continue;

  const { error: updateError } = await admin
    .from("recordings")
    .update({ audio_path: audioPath, cover_path: coverPath })
    .eq("id", row.id);
  if (updateError) throw updateError;
  moved++;
}
console.log(`Checked ${rows.length} recording(s); moved files for ${moved}.`);
