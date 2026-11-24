/**
 * Browser-only helpers for the upload form.
 * (They use <audio>, <canvas> and XMLHttpRequest, which don't exist on the server.)
 */

/**
 * Reads a recording's length by loading it into an <audio> element.
 * Returns null if the browser can't decode it — which usually means the
 * file is broken or in a format phones won't play either.
 */
export function readAudioDuration(file: File, timeoutMs = 15_000): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = document.createElement("audio");
    const url = URL.createObjectURL(file);
    let settled = false;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const d = audio.duration;
      finish(Number.isFinite(d) && d > 0 ? d : null);
    };
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

const COVER_MAX_EDGE = 1600;

/**
 * Shrinks a cover photo for the web: at most 1600px on the longest edge,
 * re-encoded as WebP (or JPEG where WebP encoding isn't supported, e.g. older Safari).
 * A 6 MB phone photo typically becomes ~200–400 KB, so the listening page
 * loads fast on mobile data. Falls back to the original file if anything fails.
 */
export async function optimizeCover(file: File): Promise<{ blob: Blob; fileName: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, COVER_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const toBlob = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

    let blob = await toBlob("image/webp");
    let ext = "webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await toBlob("image/jpeg");
      ext = "jpg";
    }
    if (!blob) throw new Error("encode failed");
    // Keep the original if re-encoding somehow made it bigger.
    if (blob.size >= file.size) return { blob: file, fileName: file.name };
    return { blob, fileName: `cover.${ext}` };
  } catch {
    return { blob: file, fileName: file.name };
  }
}

export class UploadError extends Error {
  constructor(
    message: string,
    readonly kind: "network" | "aborted" | "rejected",
  ) {
    super(message);
  }
}

/**
 * Uploads a file to a one-time signed Supabase Storage URL, reporting progress.
 * (fetch() can't report upload progress yet; XMLHttpRequest can.)
 */
export function uploadWithProgress(
  signedUrl: string,
  body: Blob,
  contentType: string,
  apiKey: string,
  onProgress: (loadedBytes: number) => void,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signedUrl);
    xhr.setRequestHeader("content-type", contentType);
    xhr.setRequestHeader("x-upsert", "false"); // never overwrite
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("apikey", apiKey);

    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(body.size);
        resolve();
      } else {
        reject(new UploadError(`Upload rejected (${xhr.status})`, "rejected"));
      }
    };
    xhr.onerror = () => reject(new UploadError("Network error", "network"));
    xhr.onabort = () => reject(new UploadError("Upload cancelled", "aborted"));

    if (signal.aborted) return xhr.abort();
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}
