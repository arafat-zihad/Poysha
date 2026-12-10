import { fetch } from "expo/fetch";

export type ProfileFields = {
  fullName: string;
  username: string;
  bio: string | null;
  about: string | null;
  profilePhoto: string | null;
  featuredLink: string | null;
};

export type Account = ProfileFields & { id: number; email: string; profileRevision: string };

export type AnalyticsRow = { key: string; views: number };
export type DateRange = 7 | 30 | 90;

export type AnalyticsReport = {
  totalViews: number | null;
  change: number | null;
  series: { start: number; views: number }[] | null;
  referrers: AnalyticsRow[] | null;
  sharePerformance: { sources: AnalyticsRow[] | null; campaigns: AnalyticsRow[] | null };
  partial: boolean;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly field?: string) {
    super(message);
    this.name = "ApiError";
  }
}

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export const isEndedSession = (error: unknown) => error instanceof ApiError &&
  (error.status === 401 || (error.status === 403 && error.message === "This account is suspended."));

function origin() {
  const url = new URL(process.env.EXPO_PUBLIC_API_URL || "https://api.poysha.bd");
  if ((url.protocol !== "https:" && !(__DEV__ && url.protocol === "http:")) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Set EXPO_PUBLIC_API_URL to the Express API origin.");
  }
  return url.origin;
}

export async function request<T>(path: string, options: {
  method?: "POST" | "PATCH";
  body?: object;
  token?: string;
  signal?: AbortSignal;
} = {}): Promise<T> {
  const url = `${origin()}/api/mobile${path}`;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (options.signal?.aborted) cancel();
  options.signal?.addEventListener("abort", cancel);
  const timeout = setTimeout(cancel, 15_000);
  try {
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(options.body && { "Content-Type": "application/json" }),
        ...(options.token && { Authorization: `Bearer ${options.token}` }),
      },
      body: options.body && JSON.stringify(options.body),
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });
    let result: { data?: T; message?: string; field?: string };
    try {
      result = await response.json();
    } catch {
      if (controller.signal.aborted) throw new Error("Request canceled");
      throw new ApiError("Poysha returned an unexpected response. Try again shortly.", response.status);
    }
    if (!response.ok) throw new ApiError(result?.message ?? "Could not complete this request.", response.status, result?.field);
    if (!result || !Object.hasOwn(result, "data")) throw new Error("Poysha returned an unexpected response.");
    return result.data as T;
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    throw new Error(controller.signal.aborted
      ? "The request timed out. Try again."
      : "Could not reach Poysha. Check your connection and try again.");
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", cancel);
  }
}

export const publicOrigin = (process.env.EXPO_PUBLIC_SITE_URL || "https://poysha.bd").replace(/\/+$/, "");

export function publicLink(username: string) {
  return `${publicOrigin}/${encodeURIComponent(username)}`;
}

export const trackingPlatforms = [
  { id: "facebook", label: "Facebook" },
  { id: "youtube", label: "YouTube" },
  { id: "instagram", label: "Instagram" },
] as const;

export function trackingLink(username: string, platform: string, campaign: string) {
  const query = new URLSearchParams({ utm_source: platform, utm_medium: "social" });
  if (campaign.trim()) query.set("utm_campaign", campaign.trim());
  return `${publicLink(username)}?${query}`;
}
