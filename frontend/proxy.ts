import { NextResponse, type NextRequest } from "next/server";
import { apiProxyOrigin, isProxiedApiPath } from "./src/lib/api-proxy";
import { directApiUrl, localApiUrl } from "./src/lib/api-url";

const apiOrigin = apiProxyOrigin();
const statusUrl = `${apiOrigin ?? directApiUrl() ?? localApiUrl}/api/platform/status`;
let snapshot: { maintenance: boolean; expiresAt: number } | undefined;
let pendingStatus: Promise<boolean> | undefined;

async function readMaintenanceStatus(): Promise<boolean | undefined> {
  try {
    const response = await fetch(statusUrl, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return;
    const status = await response.json();
    if (typeof status?.data?.maintenance === "boolean") return status.data.maintenance;
  } catch {
    // Public pages can still render if the status API is unreachable.
  }
}

function maintenanceStatus() {
  if (snapshot && performance.now() < snapshot.expiresAt) return snapshot.maintenance;

  pendingStatus ??= readMaintenanceStatus().then((status) => {
    // The API still checks its own controls on protected requests.
    snapshot = { maintenance: status ?? false, expiresAt: performance.now() + (status === undefined ? 1000 : 5000) };
    pendingStatus = undefined;
    return snapshot.maintenance;
  });
  return pendingStatus;
}

export async function proxy(request: NextRequest) {
  if (apiOrigin && isProxiedApiPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  if (await maintenanceStatus()) {
    return NextResponse.rewrite(new URL("/system/maintenance", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!admin(?:/|$)|system/maintenance(?:/|$)|_next/|_pa/|.*\\..*).*)"],
};
