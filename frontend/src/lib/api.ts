const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001"
).replace(/\/+$/, "");

type ApiResponse<T> = {
  message: string;
  data: T;
};

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResponse<T>> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new Error(
      "Could not connect to Poysha. Check your internet connection and try again.",
    );
  }

  let result: ApiResponse<T> & { message?: string };
  try {
    result = (await response.json()) as ApiResponse<T> & {
      message?: string;
    };
  } catch {
    throw new Error(
      response.ok
        ? "The server returned an invalid response."
        : `The API returned an unexpected response (${response.status}). Check that the Poysha backend is running.`,
    );
  }

  if (!response.ok) {
    throw new Error(result.message || "Something went wrong. Please try again.");
  }

  return result;
}

export type CreatorAccount = {
  id: number;
  fullName: string;
  email: string;
  role: string;
  username: string | null;
  profilePhoto: string | null;
  bio: string | null;
};

export type PublicCreatorProfile = Omit<
  Pick<CreatorAccount, "username" | "fullName" | "profilePhoto" | "bio">,
  "username"
> & {
  username: string;
  supporters: number;
  mockCheckoutEnabled: boolean;
};

export type EarningsSummary = {
  currency: string;
  pendingAmount: string;
  availableAmount: string;
  paidAmount: string;
  totalEarned: string;
  supporters: number;
  mockCheckoutEnabled: boolean;
};

export type MockCheckout = {
  amount: string;
  status: "pending" | "completed" | "cancelled" | "expired";
  username: string;
  creatorName: string;
};

export function createMockCheckout(input: {
  username: string;
  amount: string;
  supporterName: string;
  message: string;
  agreed: boolean;
}) {
  return request<{ id: string }>("/api/mock-payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getMockCheckout(id: string, signal: AbortSignal) {
  return request<MockCheckout>(`/api/mock-payments/${encodeURIComponent(id)}`, { signal, cache: "no-store" });
}

export function finishMockCheckout(id: string, action: "pay" | "cancel") {
  return request<MockCheckout>(`/api/mock-payments/${encodeURIComponent(id)}`, {
    method: "POST",
    body: JSON.stringify({ action }),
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

export function getCreatorAnalytics(signal: AbortSignal) {
  return request<CreatorAnalytics>("/api/creator/analytics", { signal });
}

export function registerCreator(input: {
  fullName: string;
  email: string;
  username: string;
  password: string;
}) {
  return request<{
    user: Pick<CreatorAccount, "id" | "fullName" | "email" | "role">;
    profile: Pick<CreatorAccount, "profilePhoto" | "bio"> & {
      username: string;
    };
  }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginCreator(input: { email: string; password: string }) {
  return request<{ id: number; fullName: string; email: string; role: string }>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function getCurrentCreator() {
  return request<CreatorAccount>("/api/auth/me");
}

export function getPublicCreatorProfile(username: string) {
  return request<PublicCreatorProfile>(
    `/api/creator/profile/${encodeURIComponent(username)}`,
    { cache: "no-store" },
  );
}

export function getEarningsSummary(signal?: AbortSignal) {
  return request<EarningsSummary>("/api/creator/earnings", { signal, cache: "no-store" });
}

export type CreatorProfileUpdate = {
  fullName: string;
  username: string;
  bio: string;
  profilePhoto: string | null;
};

export function updateCreatorProfile(input: CreatorProfileUpdate) {
  return request<Pick<CreatorAccount, "fullName" | "bio" | "profilePhoto" | "username">>(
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
