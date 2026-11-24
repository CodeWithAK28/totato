import { describe, expect, it } from "vitest";
import { assertProductionSiteUrl, normalizeSiteUrl } from "@/lib/env/site-url";

describe("normalizeSiteUrl", () => {
  it("strips a trailing slash", () => {
    expect(normalizeSiteUrl("https://example.com/")).toBe("https://example.com");
  });

  it("keeps a local dev URL with port", () => {
    expect(normalizeSiteUrl("http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("rejects URLs with a path", () => {
    expect(() => normalizeSiteUrl("https://example.com/app")).toThrow();
  });

  it("rejects non-http protocols", () => {
    expect(() => normalizeSiteUrl("ftp://example.com")).toThrow();
  });
});

describe("assertProductionSiteUrl (protects printed QR codes)", () => {
  it("accepts a permanent https custom domain", () => {
    expect(() => assertProductionSiteUrl("https://totato.example")).not.toThrow();
  });

  it.each([
    ["localhost", "http://localhost:3000"],
    ["https localhost", "https://localhost"],
    ["plain http", "http://totato.example"],
    ["vercel preview URL", "https://totato-git-main-anisha.vercel.app"],
    ["storage URL", "https://abc.supabase.co"],
    ["temporary Cloudflare tunnel", "https://quiet-river-1234.trycloudflare.com"],
    ["temporary ngrok tunnel", "https://abc123.ngrok-free.app"],
  ])("rejects %s", (_label, url) => {
    expect(() => assertProductionSiteUrl(url)).toThrow();
  });
});
