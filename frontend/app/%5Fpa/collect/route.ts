import { addressFrom, createCollectRoute } from "@chokh/next/collect";

export const POST = createCollectRoute({
  url: process.env.NEXT_PUBLIC_CHOKH_URL,
  proxySecret: process.env.CHOKH_PROXY_SECRET,
  // Vercel overwrites the forwarded address. Other deployments need a trusted edge configuration.
  clientAddress: process.env.VERCEL === "1" ? addressFrom.firstForwardedFor : () => undefined,
});
