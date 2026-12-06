import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the "X-Powered-By: Next.js" header.
  poweredByHeader: false,
  // The TV player is a plain HTML page in /public; open it at http://localhost:3000/player
  async rewrites() {
    return [{ source: "/player", destination: "/player.html" }];
  },
};

export default nextConfig;
