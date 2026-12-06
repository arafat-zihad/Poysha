import { chokhUrl } from "@/src/lib/chokh-url";

const scripts = new Set(["a.js", "v.js", "e.js"]);
const scriptTypes = new Set(["text/javascript", "application/javascript", "application/x-javascript"]);

export async function GET(request: Request, { params }: { params: Promise<{ script: string }> }) {
  const { script } = await params;
  const url = chokhUrl();
  const unavailable = (status: number) => new Response(null, {
    status,
    headers: { "Cache-Control": "no-store" },
  });

  if (!url || !scripts.has(script)) return unavailable(404);

  try {
    // Fetch public assets independently of browser cookies and other request headers.
    const upstream = await fetch(`${url}/${script}`, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5_000)]),
    });
    const type = upstream.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
    if (upstream.status !== 200 || !type || !scriptTypes.has(type)) {
      await upstream.body?.cancel();
      return unavailable(upstream.status === 404 ? 404 : 502);
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/javascript; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  } catch {
    return unavailable(502);
  }
}
