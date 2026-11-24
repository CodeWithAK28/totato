import { describe, expect, it } from "vitest";
import {
  audioMimeFromFileName,
  coverMimeFromFileName,
  detectAudioMime,
  detectCoverMime,
  formatBytes,
  formatDuration,
} from "@/lib/recordings/file-types";

const bytes = (...parts: (string | number[])[]) => {
  const out: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") out.push(...[...part].map((c) => c.charCodeAt(0)));
    else out.push(...part);
  }
  while (out.length < 16) out.push(0);
  return new Uint8Array(out);
};

describe("file names", () => {
  it.each([
    ["song.mp3", "audio/mpeg"],
    ["Voice Memo.M4A", "audio/mp4"],
    ["take-2.wav", "audio/wav"],
    ["song.ogg", null],
    ["song.mp3.exe", null],
    ["noextension", null],
  ])("%s → %s", (name, expected) => {
    expect(audioMimeFromFileName(name)).toBe(expected);
  });

  it.each([
    ["photo.JPG", "image/jpeg"],
    ["photo.jpeg", "image/jpeg"],
    ["art.png", "image/png"],
    ["art.webp", "image/webp"],
    ["art.gif", null],
    ["art.svg", null], // SVG can contain scripts — not accepted
  ])("%s → %s", (name, expected) => {
    expect(coverMimeFromFileName(name)).toBe(expected);
  });
});

describe("audio content detection (magic numbers)", () => {
  it("recognises MP3 with an ID3 tag", () => {
    expect(detectAudioMime(bytes("ID3", [4, 0, 0]))).toBe("audio/mpeg");
  });
  it("recognises a raw MP3 frame", () => {
    expect(detectAudioMime(bytes([0xff, 0xfb, 0x90, 0x64]))).toBe("audio/mpeg");
  });
  it("recognises WAV", () => {
    expect(detectAudioMime(bytes("RIFF", [0x24, 0, 0, 0], "WAVE"))).toBe("audio/wav");
  });
  it("recognises M4A (iPhone Voice Memos)", () => {
    expect(detectAudioMime(bytes([0, 0, 0, 0x20], "ftypM4A "))).toBe("audio/mp4");
  });
  it.each([
    ["an HTML page", bytes("<!DOCTYPE html>")],
    ["a PNG renamed to .mp3", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ["a WebP (RIFF but not WAVE)", bytes("RIFF", [0, 0, 0, 0], "WEBP")],
    ["too few bytes", new Uint8Array([0x49, 0x44])],
  ])("rejects %s", (_label, input) => {
    expect(detectAudioMime(input)).toBeNull();
  });
});

describe("image content detection (magic numbers)", () => {
  it("recognises JPEG, PNG and WebP", () => {
    expect(detectCoverMime(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectCoverMime(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectCoverMime(bytes("RIFF", [0, 0, 0, 0], "WEBP"))).toBe("image/webp");
  });
  it("rejects non-images", () => {
    expect(detectCoverMime(bytes("<svg xmlns="))).toBeNull();
    expect(detectCoverMime(bytes("ID3"))).toBeNull();
  });
});

describe("formatting", () => {
  it("formats sizes and durations", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(50 * 1024 * 1024)).toBe("50.0 MB");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(900)).toBe("15:00");
  });
});
