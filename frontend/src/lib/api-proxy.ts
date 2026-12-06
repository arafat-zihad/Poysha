const services = "auth|creator|admin|health|platform|mock-payments";
const apiPath = new RegExp(`^/api/(?:${services})(?:/|$)`, "i");

export const apiProxySource = `/api/:service(${services})/:path*`;

export function isProxiedApiPath(pathname: string) {
  return apiPath.test(pathname);
}

export function apiProxyOrigin() {
  const value = process.env.API_PROXY_TARGET?.trim();
  if (!value) return undefined;

  const url = URL.parse(value);
  const localHttp = process.env.VERCEL !== "1" && url?.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!url || (url.protocol !== "https:" && !localHttp) || url.username || url.password ||
    url.pathname !== "/" || url.search || url.hash) {
    throw new Error("API_PROXY_TARGET must be an HTTPS origin. Local testing can use loopback HTTP.");
  }
  return url.origin;
}
