import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This prototype relies on request-time cookies, per-request database reads,
  // and Node.js streaming. The classic dynamic-rendering model is easier to
  // reason about than Cache Components for this shape of app.
  cacheComponents: false,
  // Keeps the production build deployable on Vercel and in the Docker fallback.
  output: "standalone",
  devIndicators: false,
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
