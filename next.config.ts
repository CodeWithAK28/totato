import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is turned OFF on purpose for this MVP. Almost every page
  // here is per-request anyway (signed-in dashboard, live listening page that
  // must disappear immediately after deletion), and the classic dynamic
  // rendering model is simpler to reason about. We can revisit later.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
