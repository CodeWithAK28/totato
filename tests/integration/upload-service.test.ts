import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDraft, discardRecording, finalize, sweepOrphanFiles } from "@/lib/recordings/upload-service";
import { admin, createTestUser, deleteTestUser, fileIn, insertRecording, newStorageKey, tinyMp3, type TestUser } from "./helpers";

/**
 * Runs the real upload process (draft → upload → finalize) against the dev
 * project, including the failure paths that must leave nothing behind.
 */

let user: TestUser;
let otherUser: TestUser;

const tinyPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);

function request(overrides: Record<string, unknown> = {}) {
  return {
    title: "  Birthday song  ",
    description: "",
    personalLetter: "Happy birthday!",
    audio: { fileName: "song.mp3", sizeBytes: tinyMp3.length, durationSeconds: 12.345 },
    cover: null,
    ...overrides,
  };
}

/** What the browser does with the one-time upload link. */
async function browserUpload(signedUrl: string, body: Uint8Array, contentType: string) {
  const res = await fetch(signedUrl, {
    method: "PUT",
    headers: { "content-type": contentType, "x-upsert": "false", apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    body: new Blob([body as BlobPart]),
  });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`);
}

async function rowExists(id: string) {
  const { data } = await admin.from("recordings").select("id").eq("id", id);
  return (data ?? []).length === 1;
}

async function fileExists(bucket: string, path: string) {
  const { data } = await admin.storage.from(bucket).exists(path);
  return data === true;
}

beforeAll(async () => {
  user = await createTestUser("up");
  otherUser = await createTestUser("up2");
});

afterAll(async () => {
  await deleteTestUser(user);
  await deleteTestUser(otherUser);
});

describe("happy path", () => {
  it("creates a draft, accepts the upload and publishes it", async () => {
    const draft = await createDraft(user.id, request({ cover: { fileName: "art.png", sizeBytes: tinyPng.length } }));
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;

    // Paths are inside the user's folder with random file names.
    // A random per-recording folder: no account or recording id in the path.
    expect(draft.value.audio.path).toMatch(/^[0-9a-f]{32}\/[0-9a-f]{16}\.mp3$/);
    expect(draft.value.audio.path).not.toContain(user.id);
    expect(draft.value.audio.path).not.toContain(draft.value.recordingId);
    expect(draft.value.cover?.path.split("/")[0]).toBe(draft.value.audio.path.split("/")[0]);
    expect(draft.value.cover?.path).toMatch(/\.png$/);

    // While pending, it's saved but not published.
    const { data: pending } = await admin.from("recordings").select("status, title, description").eq("id", draft.value.recordingId).single();
    expect(pending).toEqual({ status: "pending", title: "Birthday song", description: null });

    await browserUpload(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");
    await browserUpload(draft.value.cover!.signedUrl, tinyPng, "image/png");

    const result = await finalize(user.id, draft.value.recordingId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.publicId).toMatch(/^[A-Za-z0-9_-]{22}$/);

    const { data: row } = await admin
      .from("recordings")
      .select("status, audio_mime_type, audio_size_bytes, duration_seconds")
      .eq("id", draft.value.recordingId)
      .single();
    expect(row).toEqual({
      status: "published",
      audio_mime_type: "audio/mpeg",
      audio_size_bytes: tinyMp3.length,
      duration_seconds: 12.35,
    });

    // Finalizing twice (double click) is harmless.
    const again = await finalize(user.id, draft.value.recordingId);
    expect(again).toEqual(result);
  });
});

describe("rejections that leave nothing behind", () => {
  it("rejects unsupported file types before creating anything", async () => {
    const draft = await createDraft(user.id, request({ audio: { fileName: "song.ogg", sizeBytes: 10, durationSeconds: 5 } }));
    expect(draft).toEqual({ ok: false, error: expect.stringMatching(/MP3, WAV or M4A/) });
  });

  it("discards a fake audio file (HTML renamed to .mp3)", async () => {
    const draft = await createDraft(user.id, request());
    if (!draft.ok) throw new Error(draft.error);
    // Bucket accepts the declared type, but the content is not audio.
    await browserUpload(draft.value.audio.signedUrl, new TextEncoder().encode("<!DOCTYPE html><script>"), "audio/mpeg");

    const result = await finalize(user.id, draft.value.recordingId);
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/doesn't look like a valid/) });
    expect(await rowExists(draft.value.recordingId)).toBe(false);
    expect(await fileExists("audio", draft.value.audio.path)).toBe(false);
  });

  it("discards the draft if the file never arrived (lost connection)", async () => {
    const draft = await createDraft(user.id, request());
    if (!draft.ok) throw new Error(draft.error);

    const result = await finalize(user.id, draft.value.recordingId);
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/didn't finish uploading/) });
    expect(await rowExists(draft.value.recordingId)).toBe(false);
  });

  it("a cancelled upload removes the row and any uploaded file", async () => {
    const draft = await createDraft(user.id, request());
    if (!draft.ok) throw new Error(draft.error);
    await browserUpload(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");

    expect(await discardRecording(user.id, draft.value.recordingId, { onlyPending: true })).toBe(true);
    expect(await rowExists(draft.value.recordingId)).toBe(false);
    expect(await fileExists("audio", draft.value.audio.path)).toBe(false);
  });
});

describe("ownership", () => {
  it("another user cannot finalize or discard someone else's upload", async () => {
    const draft = await createDraft(user.id, request());
    if (!draft.ok) throw new Error(draft.error);
    await browserUpload(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");

    expect((await finalize(otherUser.id, draft.value.recordingId)).ok).toBe(false);
    expect(await discardRecording(otherUser.id, draft.value.recordingId)).toBe(false);
    expect(await rowExists(draft.value.recordingId)).toBe(true);
    expect(await fileExists("audio", draft.value.audio.path)).toBe(true);
  });

  it("'cancel upload' cannot delete an already published recording", async () => {
    const draft = await createDraft(user.id, request());
    if (!draft.ok) throw new Error(draft.error);
    await browserUpload(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");
    await finalize(user.id, draft.value.recordingId);

    expect(await discardRecording(user.id, draft.value.recordingId, { onlyPending: true })).toBe(false);
    expect(await rowExists(draft.value.recordingId)).toBe(true);
  });
});

describe("orphan file sweep", () => {
  async function put(path: string) {
    const signed = await admin.storage.from("audio").createSignedUploadUrl(path);
    if (signed.error) throw signed.error;
    await browserUpload(signed.data.signedUrl, tinyMp3, "audio/mpeg");
  }

  it("removes unused and abandoned files but never a file a recording uses", async () => {
    const recording = await insertRecording(user.id);
    const leftover = fileIn(recording.storage_key); // e.g. an unfinished replacement
    const abandonedKey = newStorageKey(); // folder whose recording is gone
    const abandoned = fileIn(abandonedKey);
    await Promise.all([put(recording.audio_path), put(leftover), put(abandoned)]);

    // A cutoff slightly in the future counts these brand-new files as "old".
    const removed = await sweepOrphanFiles({ olderThanHours: -0.1, folders: [recording.storage_key, abandonedKey] });

    expect(removed).toBe(2);
    expect(await fileExists("audio", recording.audio_path)).toBe(true);
    expect(await fileExists("audio", leftover)).toBe(false);
    expect(await fileExists("audio", abandoned)).toBe(false);
  });

  it("leaves recent files alone (uploads may still be in progress)", async () => {
    const key = newStorageKey();
    const fresh = fileIn(key);
    await put(fresh);
    expect(await sweepOrphanFiles({ folders: [key] })).toBe(0);
    expect(await fileExists("audio", fresh)).toBe(true);
    await admin.storage.from("audio").remove([fresh]);
  });
});
