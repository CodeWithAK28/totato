import QRCode from "qrcode";

/**
 * QR codes for recordings.
 *
 * WHAT goes in the QR code: only the permanent page address
 *   <site>/listen/<public_id>
 * Never the audio file, and never a storage or temporary link — those expire
 * or change, and a printed card can't be updated.
 *
 * HOW it's drawn (chosen for reliable scanning by ordinary phone cameras):
 *  - Pure black on pure white: maximum contrast, works on any printer.
 *  - Error correction "Q": the code still reads with ~25% of it damaged,
 *    smudged, folded or covered — useful on gifts and cards.
 *  - A 4-module white border ("quiet zone"), which scanners need to find it.
 *  - 1024px PNG: sharp when printed up to ~8.5 cm at 300 dpi; larger still looks fine.
 *
 * These functions are pure (no environment access) so they're easy to test.
 */

const QR_OPTIONS = {
  errorCorrectionLevel: "Q",
  margin: 4,
  color: { dark: "#000000", light: "#ffffff" },
} as const;

export const QR_PNG_SIZE = 1024;

/** The permanent public address for a recording. */
export function buildListenUrl(siteUrl: string, publicId: string): string {
  if (!/^[A-Za-z0-9_-]{22}$/.test(publicId)) throw new Error("Invalid public id");
  return `${siteUrl.replace(/\/+$/, "")}/listen/${publicId}`;
}

/** A print-quality PNG of the QR code. */
export function generateQrPng(url: string, size = QR_PNG_SIZE): Promise<Buffer> {
  return QRCode.toBuffer(url, { ...QR_OPTIONS, type: "png", width: size });
}

/** A crisp SVG preview for showing on screen (as an <img> data URL). */
export async function generateQrSvgDataUrl(url: string): Promise<string> {
  const svg = await QRCode.toString(url, { ...QR_OPTIONS, type: "svg" });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** "Happy 30th Birthday, Sam!" → "totato-qr-happy-30th-birthday-sam.png" */
export function qrFileName(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return `totato-qr-${slug || "recording"}.png`;
}
