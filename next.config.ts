import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components disabled on purpose: every screen is private and per-user,
  // so request-time rendering is simpler and safer. See specs/001-auth-invitations/research.md (R7).
  cacheComponents: false,
  // The app is used at http://127.0.0.1:3000 (same host as Supabase redirects and cookies).
  // Without this, Next 16 blocks the dev HMR websocket for that origin.
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  poweredByHeader: false,
  // OCR fallback (feature 003) loads its wasm/worker files at runtime.
  serverExternalPackages: ["tesseract.js"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
