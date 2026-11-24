import { describe, expect, it } from "vitest";
import { draftRequestSchema, recordingDetailsSchema } from "@/lib/recordings/schema";

describe("recordingDetailsSchema", () => {
  it("trims text and turns empty optional fields into null", () => {
    const result = recordingDetailsSchema.parse({
      title: "  Happy Birthday  ",
      description: "   ",
      personalLetter: "Dear Sam,\r\nLove you!\r\n",
    });
    expect(result).toEqual({
      title: "Happy Birthday",
      description: null,
      personalLetter: "Dear Sam,\nLove you!",
    });
  });

  it("requires a title", () => {
    expect(recordingDetailsSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("enforces the same limits as the database", () => {
    expect(recordingDetailsSchema.safeParse({ title: "x".repeat(121) }).success).toBe(false);
    expect(recordingDetailsSchema.safeParse({ title: "ok", description: "x".repeat(1001) }).success).toBe(false);
    expect(recordingDetailsSchema.safeParse({ title: "ok", personalLetter: "x".repeat(5001) }).success).toBe(false);
    expect(recordingDetailsSchema.safeParse({ title: "ok", personalLetter: "x".repeat(5000) }).success).toBe(true);
  });
});

describe("draftRequestSchema", () => {
  const valid = {
    title: "Song",
    audio: { fileName: "song.mp3", sizeBytes: 1000, durationSeconds: 60 },
    cover: null,
  };

  it("accepts a normal request", () => {
    expect(draftRequestSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects audio over the size limit", () => {
    const big = { ...valid, audio: { ...valid.audio, sizeBytes: 50 * 1024 * 1024 + 1 } };
    expect(draftRequestSchema.safeParse(big).success).toBe(false);
  });

  it("rejects audio over the duration limit", () => {
    const long = { ...valid, audio: { ...valid.audio, durationSeconds: 16 * 60 } };
    expect(draftRequestSchema.safeParse(long).success).toBe(false);
  });

  it("rejects covers over 5 MB", () => {
    const big = { ...valid, cover: { fileName: "c.jpg", sizeBytes: 5 * 1024 * 1024 + 1 } };
    expect(draftRequestSchema.safeParse(big).success).toBe(false);
  });
});
