import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  admin,
  anon,
  createTestUser,
  deleteTestUser,
  insertRecording,
  type TestUser,
} from "./helpers";

/**
 * Proves the database rules from the recordings migration:
 * users only ever see and change their own recordings, visitors see nothing.
 */

let userA: TestUser;
let userB: TestUser;
let recordingA: { id: string; public_id: string; updated_at: string };
let recordingB: { id: string; public_id: string };

beforeAll(async () => {
  userA = await createTestUser("a");
  userB = await createTestUser("b");
  recordingA = await insertRecording(userA.id, { title: "A's song" });
  recordingB = await insertRecording(userB.id, { title: "B's song" });
});

afterAll(async () => {
  await deleteTestUser(userA);
  await deleteTestUser(userB);
});

describe("public IDs", () => {
  it("are random 22-character URL-safe strings", () => {
    expect(recordingA.public_id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(recordingA.public_id).not.toBe(recordingB.public_id);
  });

  it("are unique (duplicates rejected by the database)", async () => {
    const { error } = await admin
      .from("recordings")
      .insert({
        owner_id: userA.id,
        title: "dup",
        storage_key: "0".repeat(32),
        audio_path: `${"0".repeat(32)}/0123456789abcdef.mp3`,
        public_id: recordingA.public_id,
      });
    expect(error?.code).toBe("23505"); // unique_violation
  });
});

describe("anonymous visitors", () => {
  it("cannot read any recordings", async () => {
    const { data, error } = await anon.from("recordings").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it("cannot look one up by public_id either", async () => {
    const { data } = await anon.from("recordings").select("*").eq("public_id", recordingA.public_id);
    expect(data ?? []).toHaveLength(0);
  });
});

describe("reading", () => {
  it("user A sees only their own recordings", async () => {
    const { data, error } = await userA.client.from("recordings").select("id, owner_id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].owner_id).toBe(userA.id);
  });

  it("user A cannot fetch user B's recording by id", async () => {
    const { data } = await userA.client.from("recordings").select("*").eq("id", recordingB.id);
    expect(data).toHaveLength(0);
  });
});

describe("creating", () => {
  it("users cannot insert rows directly (only the server can)", async () => {
    const { error } = await userA.client.from("recordings").insert({
      owner_id: userA.id,
      title: "sneaky",
      audio_path: `${"0".repeat(32)}/0123456789abcdef.mp3`,
      status: "published",
    });
    expect(error).not.toBeNull();
  });
});

describe("editing", () => {
  it("user A can edit the text of their own recording", async () => {
    const { data, error } = await userA.client
      .from("recordings")
      .update({ title: "A's song (edited)", personal_letter: "Happy birthday!" })
      .eq("id", recordingA.id)
      .select("title, updated_at")
      .single();
    expect(error).toBeNull();
    expect(data!.title).toBe("A's song (edited)");
    expect(new Date(data!.updated_at).getTime()).toBeGreaterThan(new Date(recordingA.updated_at).getTime());
  });

  it("user A cannot edit user B's recording", async () => {
    const { data } = await userA.client
      .from("recordings")
      .update({ title: "hacked" })
      .eq("id", recordingB.id)
      .select();
    expect(data ?? []).toHaveLength(0);

    const { data: check } = await admin.from("recordings").select("title").eq("id", recordingB.id).single();
    expect(check!.title).toBe("B's song");
  });

  it.each([
    ["status", { status: "published" }],
    ["public_id (would break printed QR codes)", { public_id: "AAAAAAAAAAAAAAAAAAAAAA" }],
    ["owner_id", { owner_id: "00000000-0000-0000-0000-000000000000" }],
    ["audio_path", { audio_path: "someone-else/x/a.mp3" }],
    ["storage_key", { storage_key: "0".repeat(32) }],
  ])("user A cannot change %s directly", async (_label, change) => {
    const { error } = await userA.client.from("recordings").update(change).eq("id", recordingA.id);
    expect(error).not.toBeNull();
  });
});

describe("deleting", () => {
  it("user A cannot delete user B's recording", async () => {
    await userA.client.from("recordings").delete().eq("id", recordingB.id);
    const { data } = await admin.from("recordings").select("id").eq("id", recordingB.id);
    expect(data).toHaveLength(1);
  });

  it("user A can delete their own recording", async () => {
    const extra = await insertRecording(userA.id, { title: "to delete" });
    const { error } = await userA.client.from("recordings").delete().eq("id", extra.id);
    expect(error).toBeNull();
    const { data } = await admin.from("recordings").select("id").eq("id", extra.id);
    expect(data).toHaveLength(0);
  });
});

describe("database constraints", () => {
  it.each([
    ["an empty title", { title: "   " }],
    ["a title over 120 characters", { title: "x".repeat(121) }],
    ["a letter over 5000 characters", { personal_letter: "x".repeat(5001) }],
    ["an unsupported audio type", { audio_mime_type: "video/mp4" }],
    ["an unknown status", { status: "deleted" }],
    ["a file path in another recording's folder", { audio_path: `${"a".repeat(32)}/0123456789abcdef.mp3` }],
    ["a file path in the old per-account layout", { audio_path: "x/y/0123456789abcdef.mp3" }],
    ["a file name we would never issue", { storage_key: "b".repeat(32), audio_path: `${"b".repeat(32)}/song.mp3` }],
    ["a malformed storage key", { storage_key: "not-random", audio_path: "not-random/0123456789abcdef.mp3" }],
    ["published without file details", { status: "published" }],
  ])("reject %s", async (_label, overrides) => {
    await expect(insertRecording(userA.id, overrides)).rejects.toThrow();
  });

  it("accept a fully described published recording", async () => {
    const row = await insertRecording(userA.id, {
      status: "published",
      audio_mime_type: "audio/mpeg",
      audio_size_bytes: 12345,
    });
    expect(row.status).toBe("published");
  });
});
