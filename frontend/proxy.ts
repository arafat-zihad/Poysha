import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const apiProxyTarget = process.env.API_PROXY_TARGET?.trim();
  const pathname = request.nextUrl.pathname;
  if (apiProxyTarget && pathname.startsWith("/api/") && pathname !== "/api/share-image") {
    return NextResponse.next();
  }
  const api = (apiProxyTarget || (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001")).replace(/\/+$/, "");
  try {
    const response = await fetch(`${api}/api/platform/status`, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(1500),
    });
    const status = response.ok ? await response.json() : null;
    if (status?.data?.maintenance === true) {
      return NextResponse.rewrite(new URL("/system/maintenance", request.url));
    }
  } catch {
    // Public pages can still render if the status API is unreachable.
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!admin(?:/|$)|system/maintenance(?:/|$)|_next/|_pa/|.*\\..*).*)"],
};
