import { directApiUrl, localApiUrl } from "./api-url";

function apiUrl() {
  if (process.env.NEXT_PUBLIC_SAME_ORIGIN_API === "true") return "";
  const configuredUrl = directApiUrl();
  if (configuredUrl) return configuredUrl;
  if (process.env.NODE_ENV === "development" && typeof window !== "undefined" &&
      window.location.hostname === "127.0.0.1") {
    return "http://127.0.0.1:5001";
  }
  return localApiUrl;
}

type ApiResponse<T> = {
  message: string;
  data: T;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly field?: string) {
    super(message);
    this.name = "ApiError";
  }
}

export async function fetchApi(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    return await fetch(`${apiUrl()}${path}`, {
      ...init,
      credentials: "include",
      headers,
    });
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new Error(
      "Could not connect to Poysha. Check your internet connection and try again.",
    );
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetchApi(path, init);
  let result: ApiResponse<T> & { field?: string };
  try {
    result = (await response.json()) as typeof result;
  } catch {
    throw new ApiError(
      response.ok
        ? "The server returned an invalid response."
        : `Poysha returned an unexpected response (${response.status}). Please try again shortly.`,
      response.status,
    );
  }

  if (!response.ok) {
    throw new ApiError(result.message || "Something went wrong. Please try again.", response.status, result.field);
  }

  return result;
}

export type Account = {
  id: number;
  fullName: string;
  email: string;
  role: "creator" | "admin";
  profileRevision?: string;
  username: string | null;
  profilePhoto: string | null;
  bio: string | null;
  about: string | null;
  featuredLink?: string | null;
};

export type PublicCreatorProfile = Omit<
  Pick<Account, "username" | "fullName" | "profilePhoto" | "bio" | "about" | "featuredLink">,
  "username"
> & {
  username: string;
  supporters: number;
  checkoutAvailable: boolean;
  checkoutPaused: boolean;
};

export type EarningsSummary = {
  currency: string;
  pendingAmount: string;
  availableAmount: string;
  paidAmount: string;
  totalEarned: string;
  supporters: number;
  simulatedSupport: string;
  simulatedSupporters: number;
  mockCheckoutEnabled: boolean;
};

export type CreatorSupportersPage = {
  rows: {
    id: string;
    name: string | null;
    comment: string | null;
    amount: string;
    completedAt: string | null;
  }[];
  hasNext: boolean;
  offset: number;
};

export function getCreatorSupporters(page: number, signal: AbortSignal) {
  return request<CreatorSupportersPage>(`/api/creator/earnings/supporters?page=${page}`, { signal, cache: "no-store" });
}

export type ShurjopayCheckout = {
  amount: string;
  status: "pending" | "completed" | "cancelled" | "expired";
  username: string;
  creatorName: string;
};

export function createShurjopayCheckout(input: {
  username: string;
  amount: string;
  supporterName: string;
  message: string;
  agreed: boolean;
}) {
  return request<{ checkoutUrl: string }>("/api/mock-payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function verifyShurjopaySandbox(id: string, signal: AbortSignal) {
  if (!id) throw new ApiError("Checkout not found.", 404);
  return request<ShurjopayCheckout>(`/api/mock-payments/${encodeURIComponent(id)}/shurjopay/verify`, {
    method: "POST", signal,
  });
}

export type AnalyticsRow = { key: string; views: number };
export type AnalyticsComparison = AnalyticsRow & { change: number | null };

export type CreatorAnalytics = {
  totalViews: number | null;
  todayViews: number | null;
  change: number | null;
  series: { start: number; views: number }[] | null;
  pages: AnalyticsComparison[] | null;
  countries: AnalyticsComparison[] | null;
  referrers: AnalyticsRow[] | null;
  systems: AnalyticsRow[] | null;
  devices: AnalyticsRow[] | null;
  partial: boolean;
};

export type CreatorDashboardAnalytics = CreatorAnalytics & {
  sharePerformance: { sources: AnalyticsRow[] | null; campaigns: AnalyticsRow[] | null };
  supportActivity: { checkoutsStarted: number; paymentsCompleted: number; includesMockPayments: boolean } | null;
};

export function getCreatorAnalytics(signal: AbortSignal) {
  return request<CreatorDashboardAnalytics>("/api/creator/analytics", { signal });
}

export type CreatorViews = Pick<CreatorAnalytics, "totalViews" | "change" | "series">;

export function getCreatorViews(days: number, signal: AbortSignal) {
  return request<CreatorViews>(`/api/creator/analytics?days=${days}`, { signal });
}

export function checkUsernameAvailability(user: string, signal: AbortSignal) {
  const query = new URLSearchParams({ user });
  return request<{ available: boolean }>(`/api/auth/username-availability?${query}`, { signal, cache: "no-store" });
}

export function registerCreator(input: {
  fullName: string;
  email: string;
  username: string;
  password: string;
}) {
  return request<{
    user: Pick<Account, "id" | "fullName" | "email" | "role">;
    profile: Pick<Account, "profilePhoto" | "bio" | "about"> & {
      username: string;
    };
  }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginAccount(input: { email: string; password: string }) {
  return request<Pick<Account, "id" | "fullName" | "email" | "role">>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function getCurrentAccount() {
  return request<Account>("/api/auth/me", { cache: "no-store" });
}

export function getEarningsSummary(signal?: AbortSignal) {
  return request<EarningsSummary>("/api/creator/earnings", { signal, cache: "no-store" });
}

export type CreatorProfileUpdate = {
  fullName: string;
  username: string;
  bio: string;
  about: string;
  featuredLink?: string | null;
  profilePhoto: string | null;
  profileRevision?: string;
};

export function updateCreatorProfile(input: CreatorProfileUpdate) {
  return request<Pick<Account, "fullName" | "bio" | "about" | "featuredLink" | "profilePhoto" | "username" | "profileRevision">>(
    "/api/creator/profile",
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function logoutCreator() {
  return request<null>("/api/auth/logout", {
    method: "POST",
  });
}
