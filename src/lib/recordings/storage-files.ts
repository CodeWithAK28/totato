import "server-only";
import { randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Storage layout: every recording has its own folder named by a random
 * "storage key" (128 bits, hex). Files inside get random 64-bit names:
 *
 *   <storage_key>/<16 hex>.<ext>        e.g. 9f2c…e1/4be02a91c3d07f55.mp3
 *
 * Listeners receive signed links containing this path, so it must reveal
 * nothing: no account id, no internal recording id, nothing shared between
 * two recordings. The database enforces this layout (see migrations).
 */

export type Bucket = "audio" | "covers";
export const BUCKETS: readonly Bucket[] = ["audio", "covers"];

export function newStorageKey(): string {
  return randomBytes(16).toString("hex");
}

export function newFilePath(storageKey: string, ext: string): string {
  return `${storageKey}/${randomBytes(8).toString("hex")}.${ext}`;
}

const EXTENSIONS: Record<Bucket, string> = { audio: "(mp3|wav|m4a)", covers: "(jpg|png|webp)" };

/** True only for a path in this recording's folder with a name we would issue. */
export function isPathInFolder(path: unknown, storageKey: string, bucket: Bucket): path is string {
  if (typeof path !== "string" || !/^[0-9a-f]{32}$/.test(storageKey)) return false;
  return new RegExp(`^${storageKey}/[0-9a-f]{16}\\.${EXTENSIONS[bucket]}$`).test(path);
}

export type StoredObject = { path: string; createdAt: string | null };

/** Files directly inside a folder ("" = top level, which lists folders). */
export async function listFolder(bucket: Bucket, folder: string): Promise<{ files: StoredObject[]; folders: string[] }> {
  const admin = createSupabaseAdminClient();
  const files: StoredObject[] = [];
  const folders: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000, offset });
    if (error) throw error;
    for (const entry of data ?? []) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.id === null) folders.push(path);
      else files.push({ path, createdAt: entry.created_at ?? null });
    }
    if (!data || data.length < 1000) break;
  }
  return { files, folders };
}

/** Deletes the given files, 100 at a time. Throws if storage refuses. */
export async function removeFiles(bucket: Bucket, paths: string[]): Promise<void> {
  const admin = createSupabaseAdminClient();
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
}

/** Deletes every file in one recording's folder, in both buckets. */
export async function removeRecordingFolder(storageKey: string): Promise<void> {
  if (!/^[0-9a-f]{32}$/.test(storageKey)) throw new Error("Invalid storage key");
  for (const bucket of BUCKETS) {
    const { files } = await listFolder(bucket, storageKey);
    await removeFiles(
      bucket,
      files.map((file) => file.path),
    );
  }
}
