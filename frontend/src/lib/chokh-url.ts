export function chokhUrl() {
  const value = process.env.NEXT_PUBLIC_CHOKH_URL?.trim();
  if (!value) return undefined;

  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const localHttp = process.env.NODE_ENV !== "production" && local && url.protocol === "http:";
  if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_CHOKH_URL must be an HTTPS base URL. Local development can use loopback HTTP.");
  }
  return url.href.replace(/\/+$/, "");
}
