import type { NextRequest } from "next/server";
import { joinUrl } from "@/src/lib/join-url";

export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const username = query.get("user") ?? query.get("username") ?? "";
  return new Response(null, { status: 308, headers: { Location: joinUrl(username) } });
}
