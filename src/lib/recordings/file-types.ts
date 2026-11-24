/**
 * Which files we accept, and how we recognise them.
 *
 * Used in the browser (quick feedback) AND on the server (the real check).
 *
 * We never trust the file name or the browser-reported type alone: the
 * server reads the first bytes of every uploaded file and checks its
 * "magic number" — the signature real MP3/WAV/M4A/JPEG/PNG/WebP files start with.
 */

export type AudioMime = "audio/mpeg" | "audio/wav" | "audio/mp4";
export type CoverMime = "image/jpeg" | "image/png" | "image/webp";

const AUDIO_EXTENSIONS: Record<string, AudioMime> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4", // iPhone Voice Memos
};

const COVER_EXTENSIONS: Record<string, CoverMime> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const MIME_TO_EXTENSION: Record<AudioMime | CoverMime, string> = {
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/mp4": "m4a",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** For <input accept="…">. Extensions help iOS show the right files. */
export const AUDIO_ACCEPT = ".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a";
export const COVER_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

/** Canonical audio type from the file name, or null if unsupported. */
export function audioMimeFromFileName(fileName: string): AudioMime | null {
  return AUDIO_EXTENSIONS[extensionOf(fileName)] ?? null;
}

/** Canonical cover type from the file name, or null if unsupported. */
export function coverMimeFromFileName(fileName: string): CoverMime | null {
  return COVER_EXTENSIONS[extensionOf(fileName)] ?? null;
}

// ---------- Magic-number detection (first bytes of the file) ----------

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** Recognise real audio content. Needs at least the first 12 bytes. */
export function detectAudioMime(bytes: Uint8Array): AudioMime | null {
  if (bytes.length < 12) return null;
  // MP3 with ID3 tag, or a raw MPEG audio frame (11 sync bits set).
  if (ascii(bytes, 0, 3) === "ID3") return "audio/mpeg";
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  // WAV: "RIFF" <size> "WAVE"
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WAVE") return "audio/wav";
  // M4A / MP4 audio: <size> "ftyp" <brand>
  if (ascii(bytes, 4, 4) === "ftyp") return "audio/mp4";
  return null;
}

/** Recognise real image content. Needs at least the first 12 bytes. */
export function detectCoverMime(bytes: Uint8Array): CoverMime | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => bytes[i] === b)) return "image/png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
