/**
 * Rules for the public site URL — the address printed inside every QR code.
 *
 * Kept as a pure function (no process.env access) so it is easy to unit-test.
 */

const FORBIDDEN_PRODUCTION_HOSTS = [
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "[::1]",
];

/** Temporary tunnel addresses used for phone testing (`npm run dev:tunnel`). */
const TUNNEL_HOST_SUFFIXES = [".trycloudflare.com", ".ngrok-free.app", ".ngrok.io", ".loca.lt"];

export function normalizeSiteUrl(raw: string): string {
  const url = new URL(raw); // throws on garbage input
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Site URL must use http or https.");
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Site URL must be an origin only, e.g. https://example.com");
  }
  return url.origin; // no trailing slash
}

/**
 * Throws if a URL is unsafe to print inside a production QR code.
 * Printed QR codes live forever, so we refuse anything temporary.
 */
export function assertProductionSiteUrl(siteUrl: string): void {
  const url = new URL(siteUrl);
  if (url.protocol !== "https:") {
    throw new Error("Production site URL must use https.");
  }
  if (FORBIDDEN_PRODUCTION_HOSTS.includes(url.hostname)) {
    throw new Error("Production site URL cannot be localhost.");
  }
  if (url.hostname.endsWith(".vercel.app")) {
    throw new Error(
      "Production site URL cannot be a *.vercel.app deployment URL — use the permanent custom domain.",
    );
  }
  if (TUNNEL_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix))) {
    throw new Error("Production site URL cannot be a temporary tunnel address.");
  }
  if (url.hostname.endsWith(".supabase.co")) {
    throw new Error("Production site URL cannot be a storage/database URL.");
  }
}
