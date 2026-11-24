import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createTestUser, deleteTestUser, fileIn, insertRecording, newStorageKey, tinyMp3, type TestUser } from "./helpers";

/**
 * Proves the storage rules: private buckets, uploads only through
 * server-issued signed URLs, no overwrites, and owners-only access.
 * A file belongs to whoever owns the recording whose storage_key is its folder.
 */

let userA: TestUser;
let userB: TestUser;
let pathA: string;
let keyA: string;

/** What our server will do: issue a one-time upload URL for one exact path. */
async function serverSignedUpload(bucket: string, path: string, body: Uint8Array, contentType: string) {
  const signed = await admin.storage.from(bucket).createSignedUploadUrl(path);
  if (signed.error) return { error: signed.error };
  return anon.storage
    .from(bucket)
    .uploadToSignedUrl(path, signed.data.token, body, { contentType });
}

beforeAll(async () => {
  userA = await createTestUser("sa");
  userB = await createTestUser("sb");
  const recording = await insertRecording(userA.id);
  keyA = recording.storage_key;
  pathA = recording.audio_path;
  const { error } = await serverSignedUpload("audio", pathA, tinyMp3, "audio/mpeg");
  if (error) throw new Error(`setup upload failed: ${error.message}`);
});

afterAll(async () => {
  await deleteTestUser(userA);
  await deleteTestUser(userB);
});

describe("buckets", () => {
  it("are private", async () => {
    const { data } = await admin.storage.listBuckets();
    const buckets = Object.fromEntries((data ?? []).map((b) => [b.id, b]));
    expect(buckets.audio?.public).toBe(false);
    expect(buckets.covers?.public).toBe(false);
  });

  it("have no working public URL", async () => {
    const { data } = admin.storage.from("audio").getPublicUrl(pathA);
    const res = await fetch(data.publicUrl);
    expect(res.ok).toBe(false);
  });
});

describe("uploading", () => {
  it("signed-in users cannot upload directly, even into their own folder", async () => {
    const { error } = await userA.client.storage
      .from("audio")
      .upload(fileIn(keyA), tinyMp3, { contentType: "audio/mpeg" });
    expect(error).not.toBeNull();
  });

  it("a server-signed upload URL cannot overwrite an existing file", async () => {
    const { error } = await serverSignedUpload("audio", pathA, tinyMp3, "audio/mpeg");
    expect(error).not.toBeNull();
  });

  it("the audio bucket rejects non-audio content types", async () => {
    const { error } = await serverSignedUpload(
      "audio",
      `${newStorageKey()}/page.html`,
      new TextEncoder().encode("<script>alert(1)</script>"),
      "text/html",
    );
    expect(error).not.toBeNull();
  });

  it("the covers bucket rejects files over 5 MB", async () => {
    const tooBig = new Uint8Array(5 * 1024 * 1024 + 1);
    const { error } = await serverSignedUpload("covers", fileIn(newStorageKey(), "png"), tooBig, "image/png");
    expect(error).not.toBeNull();
  });
});

describe("reading", () => {
  it("the owner can create a signed URL and download their file", async () => {
    const { data, error } = await userA.client.storage.from("audio").createSignedUrl(pathA, 60);
    expect(error).toBeNull();
    const res = await fetch(data!.signedUrl);
    expect(res.ok).toBe(true);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(tinyMp3);
  });

  it("signed URLs support seeking (HTTP range requests)", async () => {
    const { data } = await userA.client.storage.from("audio").createSignedUrl(pathA, 60);
    const res = await fetch(data!.signedUrl, { headers: { Range: "bytes=0-2" } });
    expect(res.status).toBe(206);
  });

  it("another user cannot create a signed URL for it", async () => {
    const { error } = await userB.client.storage.from("audio").createSignedUrl(pathA, 60);
    expect(error).not.toBeNull();
  });

  it("another user cannot list the owner's folder", async () => {
    const { data } = await userB.client.storage.from("audio").list(keyA);
    expect(data ?? []).toHaveLength(0);
  });

  it("anonymous visitors cannot sign or download it", async () => {
    const signed = await anon.storage.from("audio").createSignedUrl(pathA, 60);
    expect(signed.error).not.toBeNull();
    const download = await anon.storage.from("audio").download(pathA);
    expect(download.error).not.toBeNull();
  });
});

describe("files outside a recording", () => {
  it("are unreadable even to the person whose account id names the folder", async () => {
    // e.g. a leftover from the old <account id>/… layout
    const legacy = `${userA.id}/${newStorageKey()}/0123456789abcdef.mp3`;
    await serverSignedUpload("audio", legacy, tinyMp3, "audio/mpeg");
    const { error } = await userA.client.storage.from("audio").createSignedUrl(legacy, 60);
    expect(error).not.toBeNull();
    await admin.storage.from("audio").remove([legacy]);
  });
});

describe("deleting", () => {
  async function stillThere() {
    const { data } = await admin.storage.from("audio").exists(pathA);
    return data === true;
  }

  it("another user cannot delete the owner's file", async () => {
    await userB.client.storage.from("audio").remove([pathA]);
    expect(await stillThere()).toBe(true);
  });

  it("not even the owner can delete files directly (only our server does, after checks)", async () => {
    await userA.client.storage.from("audio").remove([pathA]);
    expect(await stillThere()).toBe(true);
  });
});
