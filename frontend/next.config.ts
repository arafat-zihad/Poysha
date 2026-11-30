import type { NextConfig } from "next";
import { withChokh } from "@chokh/next/config";
import { chokhUrl } from "./src/lib/chokh-url";

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [{
      source: "/admin/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    }];
  },
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withChokh(nextConfig, {
  url: chokhUrl(),
});
