import type { NextConfig } from "next";
import { withChokh } from "@chokh/next/config";
import { chokhUrl } from "./src/lib/chokh-url";

const apiProxyTarget = process.env.API_PROXY_TARGET?.trim();
const apiOrigin = apiProxyTarget ? URL.parse(apiProxyTarget) : null;
if (apiProxyTarget && (!apiOrigin || apiOrigin.username || apiOrigin.password ||
    apiOrigin.pathname !== "/" || apiOrigin.search || apiOrigin.hash ||
    (apiOrigin.protocol !== "https:" &&
      !(apiOrigin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(apiOrigin.hostname))))) {
  throw new Error("API_PROXY_TARGET must be an HTTPS origin. Local testing can use loopback HTTP.");
}

const apiSource = "/api/:service(auth|creator|admin|health|platform|mock-payments)/:path*";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(apiOrigin && {
    env: { NEXT_PUBLIC_SAME_ORIGIN_API: "true" },
    async rewrites() {
      return [{ source: apiSource, destination: `${apiOrigin.origin}/api/:service/:path*` }];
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
        source: apiSource,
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

export default withChokh(nextConfig, {
  url: chokhUrl(),
});
