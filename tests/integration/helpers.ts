import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;

if (!url || !publishableKey || !secretKey) {
  throw new Error("Integration tests need .env.local with Supabase URL and both keys.");
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Bypasses RLS — plays the role of our server code. */
export const admin = createClient(url, secretKey, noSession);

/** A visitor with no account (like someone scanning a QR code). */
export const anon = createClient(url, publishableKey, noSession);

export type TestUser = { id: string; email: string; client: SupabaseClient };

/** Creates a confirmed throwaway user and returns a client signed in as them. */
export async function createTestUser(label: string): Promise<TestUser> {
  const email = `it-${label}-${randomUUID().slice(0, 8)}@example.com`;
  const password = randomBytes(18).toString("base64url");

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);

  const client = createClient(url, publishableKey, noSession);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`signIn failed: ${signIn.error.message}`);

  return { id: data.user.id, email, client };
}

/** A storage folder name and a file path in it, in the app's layout. */
export function newStorageKey() {
  return randomBytes(16).toString("hex");
}
export function fileIn(storageKey: string, ext = "mp3") {
  return `${storageKey}/${randomBytes(8).toString("hex")}.${ext}`;
}

/** Removes a test user's files and account (recordings cascade-delete). */
export async function deleteTestUser(user: TestUser | undefined) {
  if (!user) return;
  const { data: rows } = await admin.from("recordings").select("storage_key").eq("owner_id", user.id);
  const folders = [...(rows ?? []).map((row) => row.storage_key as string), user.id];
  for (const bucket of ["audio", "covers"]) {
    for (const folder of folders) {
      const paths = await listAllPaths(bucket, folder);
      if (paths.length) await admin.storage.from(bucket).remove(paths);
    }
  }
  await admin.auth.admin.deleteUser(user.id);
}

async function listAllPaths(bucket: string, prefix: string): Promise<string[]> {
  const { data } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  const paths: string[] = [];
  for (const entry of data ?? []) {
    const full = `${prefix}/${entry.name}`;
    // Folders have no id; recurse into them.
    if (entry.id === null) paths.push(...(await listAllPaths(bucket, full)));
    else paths.push(full);
  }
  return paths;
}

/** Inserts a recording row as the server would (admin client). */
export async function insertRecording(ownerId: string, overrides: Record<string, unknown> = {}) {
  const storageKey = (overrides.storage_key as string | undefined) ?? newStorageKey();
  const { data, error } = await admin
    .from("recordings")
    .insert({
      id: randomUUID(),
      owner_id: ownerId,
      storage_key: storageKey,
      title: "Test recording",
      audio_path: fileIn(storageKey),
      ...overrides,
    })
    .select()
    .single();
  if (error) throw new Error(`insertRecording failed: ${error.message}`);
  return data;
}

/** A few bytes that start like a real MP3 file (ID3 header). */
export const tinyMp3 = new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0, 0, 0, 0, 0xff, 0xfb]);
