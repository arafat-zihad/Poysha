import { cache } from "react";
import type { PublicCreatorProfile } from "./api";

export const getPublicCreator = cache(async (username: string): Promise<PublicCreatorProfile | null> => {
  if (!/^[a-z0-9_]{1,30}$/.test(username)) return null;

  const api = (process.env.API_PROXY_TARGET?.trim() || process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001").replace(/\/+$/, "");
  const response = await fetch(`${api}/api/creator/profile/${encodeURIComponent(username)}`, {
    cache: "no-store",
    redirect: "error",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load creator profile (HTTP ${response.status}).`);
  const { data }: { data: PublicCreatorProfile } = await response.json();
  return data;
});
