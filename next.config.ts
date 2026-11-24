import type { NextConfig } from "next";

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

const nextConfig: NextConfig = {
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
