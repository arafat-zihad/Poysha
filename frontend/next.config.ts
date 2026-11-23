import type { NextConfig } from "next";
import { withChokh } from "@chokh/next/config";

const nextConfig: NextConfig = {
  devIndicators: false,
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
  url: process.env.NEXT_PUBLIC_CHOKH_URL,
});
