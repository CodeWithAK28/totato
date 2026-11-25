import type { NextConfig } from "next";
import { assertProductionSiteUrl } from "./src/lib/env/site-url";

/**
 * Production deployments refuse to BUILD with settings that would break
 * printed QR codes or leave the cleanup job off. Failing here, before the
 * new version goes live, is far better than discovering it from a gift card.
 */
if (process.env.VERCEL_ENV === "production") {
  // ALLOW_TEMPORARY_SITE_URL=true marks a deliberate trial run on a
  // *.vercel.app address: allowed, but QR codes are labelled "don't print".
  const trialRun = process.env.ALLOW_TEMPORARY_SITE_URL === "true";
  if (!trialRun) {
    try {
      assertProductionSiteUrl(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    } catch (error) {
      throw new Error(
        `NEXT_PUBLIC_SITE_URL is not a valid permanent address for production: ${(error as Error).message}`,
      );
    }
  }
  if ((process.env.CRON_SECRET ?? "").length < 32) {
    throw new Error("CRON_SECRET must be set (at least 32 characters) for production deployments.");
  }
}

/**
 * Phone test mode (`npm run dev:phone`) sets NEXT_PUBLIC_SITE_URL to this
 * Mac's Wi-Fi address, e.g. http://192.168.1.20:3000. The dev server only
 * trusts localhost by default, so allow that one address too — dev only.
 */
function devOriginsFromSiteUrl(): string[] {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").hostname;
    return host && host !== "localhost" ? [host] : [];
  } catch {
    return [];
  }
}

const isDev = process.env.NODE_ENV === "development";

/** Supabase origin: images, audio and uploads come from / go to it directly. */
function supabaseOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
}

/**
 * Content Security Policy: the browser may only load scripts from this site,
 * only talk to this site and Supabase, and nobody may embed our pages in a
 * frame. If someone ever managed to inject HTML, it couldn't pull in outside
 * scripts or send data elsewhere.
 * (Next.js needs 'unsafe-inline' for its own scripts unless we use nonces,
 * which would make every page dynamic; React already escapes all user text.)
 */
function contentSecurityPolicy(): string {
  const supabase = supabaseOrigin();
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${supabase}`,
    `media-src 'self' blob: ${supabase}`,
    `connect-src 'self' ${supabase}${isDev ? " ws: wss:" : ""}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // We never need the camera, location etc.; microphone stays off too (uploads are files).
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Cache Components is turned OFF on purpose for this MVP. Almost every page
  // here is per-request anyway (signed-in dashboard, live listening page that
  // must disappear immediately after deletion), and the classic dynamic
  // rendering model is simpler to reason about. We can revisit later.
  cacheComponents: false,
  allowedDevOrigins: devOriginsFromSiteUrl(),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      {
        // Public listening pages: keep them out of search engines and don't
        // reveal the private link to any other site via the Referer header.
        source: "/listen/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/api/listen/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default nextConfig;
