import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite ships WASM files that must be loaded from node_modules, not bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        // Dealer and comparison URLs carry secret tokens: keep them out of referrers and search.
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
