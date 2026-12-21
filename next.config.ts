import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This prototype relies on request-time cookies, per-request database reads,
  // and Node.js streaming. The classic dynamic-rendering model is easier to
  // reason about than Cache Components for this shape of app.
  cacheComponents: false,
  // Keeps the production build deployable on Vercel and in the Docker fallback.
  output: "standalone",
  // The React compiler and Vue/Vite compiler load native or dynamic modules
  // at runtime; keep them out of Turbopack-generated server bundles.
  serverExternalPackages: ["esbuild", "vite", "@vitejs/plugin-vue", "vue"],
  // The run stream compiles generated React or Vue source at runtime. Include
  // the compiler packages and their dynamic dependencies in the route trace
  // for Vercel and the standalone Docker image.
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
      "./node_modules/vite/**/*",
      "./node_modules/vue/**/*",
      "./node_modules/@vitejs/plugin-vue/**/*",
      "./node_modules/.pnpm/vite@*/**/*",
      "./node_modules/.pnpm/vue@*/**/*",
      "./node_modules/.pnpm/@vitejs+plugin-vue@*/**/*",
      "./node_modules/.pnpm/@vue+*/**/*",
      "./node_modules/.pnpm/@rolldown+*/**/*",
      "./node_modules/.pnpm/rolldown@*/**/*",
      "./node_modules/.pnpm/lightningcss@*/**/*",
      "./node_modules/.pnpm/lightningcss-*/**/*",
      "./node_modules/.pnpm/postcss@*/**/*",
      "./node_modules/.pnpm/picomatch@*/**/*",
      "./node_modules/.pnpm/tinyglobby@*/**/*",
      "./node_modules/.pnpm/@oxc-project+*/**/*",
      "./node_modules/.pnpm/@babel+parser@*/**/*",
      "./node_modules/.pnpm/entities@*/**/*",
      "./node_modules/.pnpm/estree-walker@*/**/*",
      "./node_modules/.pnpm/source-map-js@*/**/*",
      "./node_modules/.pnpm/magic-string@*/**/*",
      "./node_modules/.pnpm/nanoid@*/**/*",
      "./node_modules/.pnpm/picocolors@*/**/*",
      "./node_modules/.pnpm/fdir@*/**/*",
      "./node_modules/.pnpm/detect-libc@*/**/*",
      "./node_modules/.pnpm/@jridgewell+*/**/*",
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
