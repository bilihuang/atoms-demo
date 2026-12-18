import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This prototype relies on request-time cookies, per-request database reads,
  // and Node.js streaming. The classic dynamic-rendering model is easier to
  // reason about than Cache Components for this shape of app.
  cacheComponents: false,
  // Keeps the production build deployable on Vercel and in the Docker fallback.
  output: "standalone",
  // esbuild loads a platform binary dynamically; keep it as a native Node
  // dependency instead of letting Turbopack parse its binary package.
  serverExternalPackages: ["esbuild"],
  // The run stream compiles generated React source with esbuild. These files
  // are resolved at runtime by the compiler, so include them in the route
  // trace for Vercel and the standalone Docker image.
  outputFileTracingIncludes: {
    "/api/runs/**": [
      "./node_modules/react/**/*",
      "./node_modules/react-dom/**/*",
      "./node_modules/scheduler/**/*",
      "./node_modules/esbuild/**/*",
      "./node_modules/.pnpm/@esbuild+*/**/*",
      "./node_modules/.pnpm/esbuild@*/**/*",
      "./node_modules/.pnpm/react@*/**/*",
      "./node_modules/.pnpm/react-dom@*/**/*",
      "./node_modules/.pnpm/scheduler@*/**/*",
    ],
  },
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
