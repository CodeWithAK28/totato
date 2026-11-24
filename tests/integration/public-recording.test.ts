import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getFreshAudioUrl, getPublicRecording, isValidPublicId } from "@/lib/recordings/public";
import { createDraft, finalize } from "@/lib/recordings/upload-service";
import { deleteRecording } from "@/lib/recordings/manage-service";
import { admin, createTestUser, deleteTestUser, tinyMp3, type TestUser } from "./helpers";

/**
 * The public listening page's data source. The key promise: a listener gets
 * exactly what the page shows — never who made it or anything else private.
 */

let owner: TestUser;
let published: { id: string; publicId: string };

async function put(signedUrl: string, body: Uint8Array, contentType: string) {
  const res = await fetch(signedUrl, {
    method: "PUT",
    headers: { "content-type": contentType, "x-upsert": "false", apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    body: new Blob([body as BlobPart]),
  });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`);
}

async function publish(title: string, extra: Record<string, unknown> = {}) {
  const draft = await createDraft(owner.id, {
    title,
    audio: { fileName: "a.mp3", sizeBytes: tinyMp3.length, durationSeconds: 30 },
    cover: null,
    ...extra,
  });
  if (!draft.ok) throw new Error(draft.error);
  await put(draft.value.audio.signedUrl, tinyMp3, "audio/mpeg");
  const done = await finalize(owner.id, draft.value.recordingId);
  if (!done.ok) throw new Error(done.error);
  return { id: draft.value.recordingId, publicId: done.value.publicId };
}

beforeAll(async () => {
  owner = await createTestUser("pub");
  published = await publish("For Mum", {
    description: "Recorded on the porch",
    personalLetter: "Dear Mum,\nThank you for everything.",
  });
});

afterAll(async () => {
  await deleteTestUser(owner);
});

describe("getPublicRecording", () => {
  it("returns exactly the fields the listening page shows", async () => {
    const recording = await getPublicRecording(published.publicId);
    expect(recording).not.toBeNull();
    expect(Object.keys(recording!).sort()).toEqual(
      ["audioUrl", "coverUrl", "description", "durationSeconds", "personalLetter", "title"].sort(),
    );
    expect(recording).toMatchObject({
      title: "For Mum",
      description: "Recorded on the porch",
      personalLetter: "Dear Mum,\nThank you for everything.",
      durationSeconds: 30,
      coverUrl: null, // no cover → page shows the default
    });
  });

  it("never exposes the owner's email, and no ids appear in the displayed fields", async () => {
    const recording = await getPublicRecording(published.publicId);
    expect(JSON.stringify(recording)).not.toContain(owner.email);

    const { audioUrl, coverUrl, ...displayed } = recording!;
    void coverUrl;
    const shown = JSON.stringify(displayed);
    expect(shown).not.toContain(owner.id);
    expect(shown).not.toContain(published.id);

    // The audio link is a short-lived signed link, not a permanent public file URL.
    expect(audioUrl).toMatch(/\/object\/sign\/audio\/.+\?token=/);
  });

  it("KNOWN LIMITATION (to fix in Phase 10): the signed link's file path contains the owner and recording UUIDs", async () => {
    // Random UUIDs: they grant no access, but they let someone with two links
    // see both came from the same account. Phase 10 moves files to paths that
    // don't contain account ids; this test must then be flipped to not.toContain.
    const recording = await getPublicRecording(published.publicId);
    expect(recording!.audioUrl).toContain(owner.id);
  });

  it("the audio link actually works and supports seeking", async () => {
    const recording = await getPublicRecording(published.publicId);
    const res = await fetch(recording!.audioUrl!, { headers: { Range: "bytes=0-3" } });
    expect(res.status).toBe(206);
  });

  it.each([
    ["an unknown id", "AAAAAAAAAAAAAAAAAAAAAA"],
    ["a malformed id", "not-a-real-id"],
    ["an internal recording id (UUID)", "00000000-0000-4000-8000-000000000000"],
    ["an injection attempt", "' or 1=1 --aaaaaaaaaaa"],
  ])("returns null for %s", async (_label, id) => {
    expect(await getPublicRecording(id)).toBeNull();
  });

  it("returns null for an unfinished (pending) upload", async () => {
    const draft = await createDraft(owner.id, {
      title: "Not ready",
      audio: { fileName: "a.mp3", sizeBytes: 10, durationSeconds: 5 },
      cover: null,
    });
    if (!draft.ok) throw new Error(draft.error);
    const { data } = await admin.from("recordings").select("public_id").eq("id", draft.value.recordingId).single();
    expect(await getPublicRecording(data!.public_id)).toBeNull();
  });

  it("stops working the moment a recording is deleted", async () => {
    const doomed = await publish("Temporary");
    expect(await getPublicRecording(doomed.publicId)).not.toBeNull();
    expect((await deleteRecording(owner.id, doomed.id)).ok).toBe(true);
    expect(await getPublicRecording(doomed.publicId)).toBeNull();
    expect(await getFreshAudioUrl(doomed.publicId)).toBeNull();
  });
});

describe("isValidPublicId", () => {
  it("accepts only 22-character URL-safe ids", () => {
    expect(isValidPublicId(published.publicId)).toBe(true);
    expect(isValidPublicId("short")).toBe(false);
    expect(isValidPublicId(123)).toBe(false);
  });
});
