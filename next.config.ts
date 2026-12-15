import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: false },
  async headers() {
    return [
      {
        // Embed widget route: must stay framable from any origin (that's
        // the whole point — other sites <iframe> this page). Next.js does
        // not set X-Frame-Options by default and there's no global CSP yet,
        // so this is mostly a defensive, explicit "stay open" guarantee for
        // this one path only, scoped so it can never affect any other route.
        source: "/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
        ],
      },
    ];
  },
};

export default nextConfig;
