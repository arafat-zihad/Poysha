import { NextResponse, type NextRequest } from "next/server";
import { apiProxyOrigin, isProxiedApiPath } from "./src/lib/api-proxy";
import { directApiUrl, localApiUrl } from "./src/lib/api-url";

export async function proxy(request: NextRequest) {
  const apiOrigin = apiProxyOrigin();
  if (apiOrigin && isProxiedApiPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  const api = apiOrigin ?? directApiUrl() ?? localApiUrl;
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
