import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * getListenUrl reads its settings when the module loads, so each test sets
 * the environment first and then imports a fresh copy.
 */
async function loadWith(env: Record<string, string>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_FAKE");
  return import("@/lib/qr/listen-url");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

const ID = "f8tB0RRLia__TJ0PxaAZwg";

describe("getListenUrl production guard (protects printed QR codes)", () => {
  it("allows localhost while developing, and flags it as a development URL", async () => {
    const { getListenUrl, isDevelopmentSiteUrl } = await loadWith({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" });
    expect(getListenUrl(ID)).toBe(`http://localhost:3000/listen/${ID}`);
    expect(isDevelopmentSiteUrl()).toBe(true);
  });

  it("flags a phone-testing tunnel as a development URL", async () => {
    const { isDevelopmentSiteUrl } = await loadWith({ NEXT_PUBLIC_SITE_URL: "https://quiet-river-1234.trycloudflare.com" });
    expect(isDevelopmentSiteUrl()).toBe(true);
  });

  it.each([
    ["localhost", "http://localhost:3000"],
    ["a Vercel preview URL", "https://totato-abc123-anisha.vercel.app"],
    ["plain http", "http://totato.example"],
    ["a temporary tunnel", "https://quiet-river-1234.trycloudflare.com"],
  ])("refuses %s on the production deployment", async (_label, siteUrl) => {
    const { getListenUrl } = await loadWith({ NEXT_PUBLIC_SITE_URL: siteUrl, VERCEL_ENV: "production" });
    expect(() => getListenUrl(ID)).toThrow();
  });

  it("uses the permanent domain on the production deployment", async () => {
    const { getListenUrl, isDevelopmentSiteUrl } = await loadWith({
      NEXT_PUBLIC_SITE_URL: "https://totato.example",
      VERCEL_ENV: "production",
    });
    expect(getListenUrl(ID)).toBe(`https://totato.example/listen/${ID}`);
    expect(isDevelopmentSiteUrl()).toBe(false);
  });
});
