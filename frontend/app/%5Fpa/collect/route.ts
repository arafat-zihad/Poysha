import { addressFrom, createCollectRoute } from "@chokh/next/collect";
import { chokhUrl } from "@/src/lib/chokh-url";

const maxBodyBytes = 64 * 1024;
const url = chokhUrl();
const collect = createCollectRoute({
  url,
  maxBodyBytes,
  proxySecret: process.env.CHOKH_PROXY_SECRET,
  // Vercel overwrites the forwarded address. Other deployments need a trusted edge configuration.
  clientAddress: process.env.VERCEL === "1" ? addressFrom.firstForwardedFor : () => undefined,
});

export async function POST(request: Request) {
  const discard = () => new Response(null, { status: 202 });
  if (!url || !request.body || Number(request.headers.get("content-length")) > maxBodyBytes) {
    return discard();
  }

  const reader = request.body.getReader();
  const body = new Uint8Array(maxBodyBytes);
  let length = 0;
  let complete = false;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 5000);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        complete = true;
        break;
      }
      if (value.byteLength > maxBodyBytes - length) return discard();
      body.set(value, length);
      length += value.byteLength;
    }
    if (!length || timedOut || request.signal.aborted) return discard();
  } catch {
    return discard();
  } finally {
    clearTimeout(timeout);
    if (!complete) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  return collect(new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: body.subarray(0, length),
  }));
}
