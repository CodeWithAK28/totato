import jsQR from "jsqr";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { buildListenUrl, generateQrPng, qrFileName, QR_PNG_SIZE } from "@/lib/qr/qr-code";

/** Reads a QR code PNG back into text — the same job a phone camera does. */
function decode(png: Buffer): string | null {
  const image = PNG.sync.read(png);
  const result = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
  return result?.data ?? null;
}

const SITE = "https://totato.example";
const ID_A = "f8tB0RRLia__TJ0PxaAZwg";
const ID_B = "Zq3_x-9KLmN0pQrStUvWxY";

describe("buildListenUrl", () => {
  it("builds the permanent /listen URL", () => {
    expect(buildListenUrl(SITE, ID_A)).toBe(`${SITE}/listen/${ID_A}`);
  });

  it("tolerates a trailing slash on the site URL", () => {
    expect(buildListenUrl(`${SITE}/`, ID_A)).toBe(`${SITE}/listen/${ID_A}`);
  });

  it.each(["", "short", "has spaces in it 123456", "../../etc/passwd/aaaaaaa", `${ID_A}x`])(
    "rejects malformed public id %j",
    (bad) => {
      expect(() => buildListenUrl(SITE, bad)).toThrow();
    },
  );
});

describe("generateQrPng", () => {
  it("is a 1024px PNG", async () => {
    const png = await generateQrPng(buildListenUrl(SITE, ID_A));
    const image = PNG.sync.read(png);
    expect(image.width).toBe(QR_PNG_SIZE);
    expect(image.height).toBe(QR_PNG_SIZE);
  });

  it("decodes to exactly the recording's listening URL (what a phone camera sees)", async () => {
    const url = buildListenUrl(SITE, ID_A);
    expect(decode(await generateQrPng(url))).toBe(url);
  });

  it("contains only the page URL — never a storage or audio link", async () => {
    const text = decode(await generateQrPng(buildListenUrl(SITE, ID_A)))!;
    expect(text).not.toMatch(/supabase|storage|token=|\.mp3|\.m4a|\.wav/i);
    expect(new URL(text).pathname).toBe(`/listen/${ID_A}`);
  });

  it("is identical every time for the same recording (re-downloads match the printed one)", async () => {
    const url = buildListenUrl(SITE, ID_A);
    const [first, second] = await Promise.all([generateQrPng(url), generateQrPng(url)]);
    expect(first.equals(second)).toBe(true);
  });

  it("differs between recordings, and each decodes to its own URL", async () => {
    const urlA = buildListenUrl(SITE, ID_A);
    const urlB = buildListenUrl(SITE, ID_B);
    const [pngA, pngB] = await Promise.all([generateQrPng(urlA), generateQrPng(urlB)]);
    expect(pngA.equals(pngB)).toBe(false);
    expect(decode(pngA)).toBe(urlA);
    expect(decode(pngB)).toBe(urlB);
  });

  it("still scans when printed small (200px)", async () => {
    const url = buildListenUrl(SITE, ID_A);
    expect(decode(await generateQrPng(url, 200))).toBe(url);
  });

  it("still scans with a chunk of it covered (error correction)", async () => {
    const url = buildListenUrl(SITE, ID_A);
    const image = PNG.sync.read(await generateQrPng(url));
    // Paint a grey "sticker" over part of the code, away from the corner markers.
    for (let y = 440; y < 560; y++) {
      for (let x = 600; x < 760; x++) {
        const i = (y * image.width + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 128;
      }
    }
    expect(decode(PNG.sync.write(image))).toBe(url);
  });
});

describe("qrFileName", () => {
  it.each([
    ["Happy 30th Birthday, Sam!", "totato-qr-happy-30th-birthday-sam.png"],
    ["Café für Zoë", "totato-qr-cafe-fur-zoe.png"],
    ["💖💖💖", "totato-qr-recording.png"],
    ['../../evil"name.png', "totato-qr-evil-name-png.png"],
  ])("%j → %s", (title, expected) => {
    expect(qrFileName(title)).toBe(expected);
  });

  it("stays short for long titles", () => {
    expect(qrFileName("a".repeat(200)).length).toBeLessThanOrEqual("totato-qr-.png".length + 60);
  });
});
