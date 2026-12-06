import type { NextConfig } from "next";
import { apiProxyOrigin, apiProxySource } from "./src/lib/api-proxy";
import { chokhUrl } from "./src/lib/chokh-url";

const apiOrigin = apiProxyOrigin();
chokhUrl();

const nextConfig: NextConfig = {
  devIndicators: false,
  env: { NEXT_PUBLIC_SAME_ORIGIN_API: String(Boolean(apiOrigin)) },
  ...(apiOrigin && {
    async rewrites() {
      return [{ source: apiProxySource, destination: `${apiOrigin}/api/:service/:path*` }];
    },
  }),
  async headers() {
    const routes = [{
      source: "/admin/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ],
    }];
    if (apiOrigin) {
      routes.push({
        source: apiProxySource,
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "x-vercel-enable-rewrite-caching", value: "0" },
        ],
      });
    }
    return routes;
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

export default nextConfig;
