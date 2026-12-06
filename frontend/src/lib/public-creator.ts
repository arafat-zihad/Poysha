import { cache } from "react";
import type { PublicCreatorProfile } from "./api";
import { apiProxyOrigin } from "./api-proxy";
import { directApiUrl, localApiUrl } from "./api-url";

export const getPublicCreator = cache(async (username: string): Promise<PublicCreatorProfile | null> => {
  if (!/^[a-z0-9_]{1,30}$/.test(username)) return null;

  const api = apiProxyOrigin() ?? directApiUrl() ?? localApiUrl;
  const response = await fetch(`${api}/api/creator/profile/${encodeURIComponent(username)}`, {
    cache: "no-store",
    redirect: "error",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load creator profile (HTTP ${response.status}).`);
  const { data }: { data: PublicCreatorProfile } = await response.json();
  return data;
});
