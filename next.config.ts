import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs/config";
import { getSupabasePublicOrigin } from "./src/lib/supabase-public-origin";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const supabaseUrl = new URL(getSupabasePublicOrigin());

const constrainedBuild = process.env.KQ_CONSTRAINED_BUILD === "1";

const nextConfig: NextConfig = {
  reactCompiler: true,
  allowedDevOrigins: ["192.168.1.124"],
  experimental: {
    // Worker and cache tuning only, for local production builds on small machines.
    ...(constrainedBuild ? { cpus: 1, webpackBuildWorker: true, webpackMemoryOptimizations: true } : {}),
    // Avoid the Turbopack task-restoration panic when restarting local dev.
    turbopackFileSystemCacheForDev: false,
    optimizePackageImports: ["lucide-react", "simple-icons"],
  },
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
  async redirects() {
    return [{
      source: "/a-propos",
      destination: "/",
      permanent: false,
    }, {
      source: "/boutique/alimentaire-cbd",
      destination: "/boutique/tisane-cbd",
      permanent: true,
    }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Vary", value: "Origin" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
        ],
      },
      {
        // The solo challenge is deliberately embedded in a sandboxed iframe
        // inside the championship. Keep DENY everywhere else, including the
        // championship itself; only its exact, immutable child may be framed
        // by the same origin. The child's own CSP and nonce handshake remain.
        source: "/kanab-quest/arene-v9/defis-32f4ff92e95f.html",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      {
        // An already-loaded V16 parent can still open its former child after
        // a deployment. Preserve the same-origin permission only for this
        // previously deployed immutable file; unrelated children stay DENY.
        source: "/kanab-quest/arene-v9/defis-a08f6a7f908d.html",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
    ];
  },
  images: {
    unoptimized: process.env.NODE_ENV !== "production",
    formats: ["image/avif", "image/webp"],
    localPatterns: [
      {
        pathname: "/**",
      },
    ],
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol === "http:" ? "http" : "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "static.wixstatic.com",
      },
      {
        protocol: "https",
        hostname: "files.cdn.printful.com",
      },
    ],
  },
  outputFileTracingExcludes: {
    // These illustrations are served as public URLs, never read by the server.
    // Legacy media helpers can otherwise trace the entire public directory into
    // pages such as /[slug], duplicating hundreds of MB in Vercel functions.
    // Keep invoice images and fonts available for server-side PDF generation.
    "/*": [
      "./public/app/**/*",
      "./public/placard/**/*",
      "./public/contest/**/*",
      "./public/mascots/**/*",
    ],
    // Uploads use Supabase and temporary files. The legacy local upload path
    // otherwise pulls public illustrations into this function alongside FFmpeg.
    // Public assets remain deployed separately and served by the CDN.
    "/api/admin/products/video/upload": ["./public/**/*"],
  },
  outputFileTracingIncludes: {
    "/api/admin/products/analysis/upload": [
      "./node_modules/@napi-rs/**",
      "./node_modules/pdfjs-dist/standard_fonts/**",
    ],
    "/api/account/orders/[orderId]/invoice": [
      "./node_modules/pdfkit/js/data/**",
    ],
    "/api/admin/orders/[orderId]/invoice": [
      "./node_modules/pdfkit/js/data/**",
    ],
  },
};

const sentrySourceMapsEnabled = Boolean(
  process.env.SENTRY_AUTH_TOKEN &&
    process.env.SENTRY_ORG &&
    process.env.SENTRY_PROJECT,
);

export default withSentryConfig(withBundleAnalyzer(nextConfig), {
  silent: true,
  telemetry: false,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
  sourcemaps: {
    disable: !sentrySourceMapsEnabled,
    deleteSourcemapsAfterUpload: true,
  },
});
