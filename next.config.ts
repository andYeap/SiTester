import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every route depends on the session cookie and the database, so there is
  // nothing useful to prerender. Keep rendering dynamic instead of opting every
  // page into Suspense boundaries.
  cacheComponents: false,
  // Halaman /panduan membaca berkas ini saat request.
  outputFileTracingIncludes: {
    "/panduan": ["./PANDUAN-PENGGUNAAN.md"],
  },
  allowedDevOrigins: ["127.0.0.1"],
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
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
