import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDraft, finalize } from "@/lib/recordings/upload-service";
import {
  cancelReplacement,
  deleteAccount,
  deleteRecording,
  finishReplacement,
  removeCover,
  startReplacement,
} from "@/lib/recordings/manage-service";
import { admin, createTestUser, deleteTestUser, tinyMp3, type TestUser } from "./helpers";

/**
 * Editing, replacing files and deleting — with the rule that matters most
 * for printed gifts: the public_id (and so the QR code) never changes.
 */

let owner: TestUser;
let stranger: TestUser;

const tinyPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const tinyWav = new Uint8Array([...new TextEncoder().encode("RIFF"), 0x24, 0, 0, 0, ...new TextEncoder().encode("WAVEfmt ")]);

async function put(signedUrl: string, body: Uint8Array, contentType: string) {
  const res = await fetch(signedUrl, {
    method: "PUT",
    headers: { "content-type": contentType, "x-upsert": "false", apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    body: new Blob([body as BlobPart]),
  });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`);
}

/** Creates a fully published recording (with cover) for a user. */
async function publishedRecording(user: TestUser) {
  const draft = await createDraft(user.id, {
    title: "Original",
    audio: { fileName: "a.mp3", sizeBytes: tinyMp3.length, durationSeconds: 10 },
    cover: { fileName: "c.png", sizeBytes: tinyPng.length },
  });
  if (!draft.ok) throw new Error(draft.error);
  await put(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");
  await put(draft.value.cover!.signedUrl, tinyPng, "image/png");
  const done = await finalize(user.id, draft.value.recordingId);
  if (!done.ok) throw new Error(done.error);
  return { id: draft.value.recordingId, publicId: done.value.publicId, audioPath: draft.value.audio.path, coverPath: draft.value.cover!.path };
}

async function getRow(id: string) {
  const { data } = await admin.from("recordings").select("*").eq("id", id).maybeSingle();
  return data;
}

async function exists(bucket: string, path: string) {
  return (await admin.storage.from(bucket).exists(path)).data === true;
}

beforeAll(async () => {
  owner = await createTestUser("mg");
  stranger = await createTestUser("mg2");
});

afterAll(async () => {
  await deleteTestUser(owner);
  await deleteTestUser(stranger);
});

describe("replacing audio", () => {
  it("swaps the file, keeps the public_id, and deletes the old file", async () => {
    const rec = await publishedRecording(owner);

    const start = await startReplacement(owner.id, rec.id, "audio", { fileName: "new take.wav", sizeBytes: tinyWav.length, durationSeconds: 42 });
    if (!start.ok) throw new Error(start.error);
    expect(start.value.path).toMatch(/\.wav$/);
    await put(start.value.signedUrl, tinyWav, start.value.contentType);

    const finish = await finishReplacement(owner.id, rec.id, "audio", start.value.path, 42);
    expect(finish.ok).toBe(true);

    const row = await getRow(rec.id);
    expect(row.public_id).toBe(rec.publicId); // QR code still valid
    expect(row.audio_path).toBe(start.value.path);
    expect(row.audio_mime_type).toBe("audio/wav");
    expect(Number(row.duration_seconds)).toBe(42);
    expect(await exists("audio", rec.audioPath)).toBe(false);
    expect(await exists("audio", start.value.path)).toBe(true);
  });

  it("rejects a fake replacement and keeps the original audio", async () => {
    const rec = await publishedRecording(owner);
    const start = await startReplacement(owner.id, rec.id, "audio", { fileName: "x.mp3", sizeBytes: 10, durationSeconds: 5 });
    if (!start.ok) throw new Error(start.error);
    await put(start.value.signedUrl, new TextEncoder().encode("not really audio at all"), "audio/mpeg");

    const finish = await finishReplacement(owner.id, rec.id, "audio", start.value.path, 5);
    expect(finish.ok).toBe(false);

    const row = await getRow(rec.id);
    expect(row.audio_path).toBe(rec.audioPath);
    expect(await exists("audio", rec.audioPath)).toBe(true);
    expect(await exists("audio", start.value.path)).toBe(false);
  });

  it("refuses paths it didn't issue (e.g. pointing at another user's file)", async () => {
    const mine = await publishedRecording(owner);
    const theirs = await publishedRecording(stranger);
    const finish = await finishReplacement(owner.id, mine.id, "audio", theirs.audioPath, 5);
    expect(finish).toEqual({ ok: false, error: "Invalid request." });
  });

  it("cancel never deletes the file currently in use", async () => {
    const rec = await publishedRecording(owner);
    await cancelReplacement(owner.id, rec.id, "audio", rec.audioPath);
    expect(await exists("audio", rec.audioPath)).toBe(true);
  });
});

describe("covers", () => {
  it("replaces and removes a cover without touching the public_id", async () => {
    const rec = await publishedRecording(owner);

    const start = await startReplacement(owner.id, rec.id, "cover", { fileName: "new.png", sizeBytes: tinyPng.length });
    if (!start.ok) throw new Error(start.error);
    await put(start.value.signedUrl, tinyPng, "image/png");
    expect((await finishReplacement(owner.id, rec.id, "cover", start.value.path)).ok).toBe(true);
    expect(await exists("covers", rec.coverPath)).toBe(false);

    expect((await removeCover(owner.id, rec.id)).ok).toBe(true);
    const row = await getRow(rec.id);
    expect(row.cover_path).toBeNull();
    expect(row.public_id).toBe(rec.publicId);
    expect(await exists("covers", start.value.path)).toBe(false);
  });
});

describe("ownership", () => {
  it("a stranger cannot replace, remove the cover of, or delete someone's recording", async () => {
    const rec = await publishedRecording(owner);

    expect((await startReplacement(stranger.id, rec.id, "audio", { fileName: "a.mp3", sizeBytes: 10, durationSeconds: 5 })).ok).toBe(false);
    expect((await removeCover(stranger.id, rec.id)).ok).toBe(false);
    expect((await deleteRecording(stranger.id, rec.id)).ok).toBe(false);

    const row = await getRow(rec.id);
    expect(row).not.toBeNull();
    expect(row.cover_path).toBe(rec.coverPath);
  });
});

describe("deleting", () => {
  it("removes the row and both files", async () => {
    const rec = await publishedRecording(owner);
    expect((await deleteRecording(owner.id, rec.id)).ok).toBe(true);
    expect(await getRow(rec.id)).toBeNull();
    expect(await exists("audio", rec.audioPath)).toBe(false);
    expect(await exists("covers", rec.coverPath)).toBe(false);
  });

  it("rejects malformed ids", async () => {
    expect((await deleteRecording(owner.id, "not-a-uuid")).ok).toBe(false);
  });
});

describe("replacement abuse guard", () => {
  it("refuses new replacement uploads once a recording's folder is full", async () => {
    const rec = await publishedRecording(owner);
    const folder = rec.audioPath.split("/")[0];
    // The audio in use + 9 unfinished uploads = the limit of 10.
    for (let i = 0; i < 9; i++) {
      const path = `${folder}/${i.toString(16).padStart(16, "0")}.mp3`;
      const signed = await admin.storage.from("audio").createSignedUploadUrl(path);
      if (signed.error) throw signed.error;
      await put(signed.data.signedUrl, tinyMp3, "audio/mpeg");
    }
    const start = await startReplacement(owner.id, rec.id, "audio", { fileName: "one-more.mp3", sizeBytes: 10, durationSeconds: 5 });
    expect(start.ok).toBe(false);
    expect((await deleteRecording(owner.id, rec.id)).ok).toBe(true); // clears the whole folder
  });
});

describe("deleting a recording mid-replacement", () => {
  it("also removes the half-finished replacement upload", async () => {
    const rec = await publishedRecording(owner);
    const start = await startReplacement(owner.id, rec.id, "audio", { fileName: "new.mp3", sizeBytes: tinyMp3.length, durationSeconds: 5 });
    if (!start.ok) throw new Error(start.error);
    await put(start.value.signedUrl, tinyMp3, "audio/mpeg");

    expect((await deleteRecording(owner.id, rec.id)).ok).toBe(true);
    expect(await exists("audio", start.value.path)).toBe(false);
    expect(await exists("audio", rec.audioPath)).toBe(false);
  });
});

describe("deleting an account", () => {
  it("removes the user, every recording and every file", async () => {
    const doomed = await createTestUser("gone");
    const a = await publishedRecording(doomed);
    const b = await publishedRecording(doomed);

    expect((await deleteAccount(doomed.id)).ok).toBe(true);

    expect((await admin.auth.admin.getUserById(doomed.id)).data.user).toBeNull();
    expect(await getRow(a.id)).toBeNull();
    expect(await getRow(b.id)).toBeNull();
    for (const path of [a.audioPath, b.audioPath]) expect(await exists("audio", path)).toBe(false);
    for (const path of [a.coverPath, b.coverPath]) expect(await exists("covers", path)).toBe(false);
  });
});
