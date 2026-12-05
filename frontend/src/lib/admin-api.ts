import { ApiError, fetchApi, request } from "./api";

export type Owner = { id: number; fullName: string };
export type ServiceCheck = {
  status: "healthy" | "unavailable" | "unconfigured";
  checkedAt: string;
  latencyMs: number | null;
  lastSuccessAt: string | null;
  failingSince: string | null;
  lastFailureAt: string | null;
};
export type SystemHealth = {
  api: ServiceCheck;
  postgres: ServiceCheck;
  chokh: ServiceCheck;
  uptimeSeconds: number;
  historyStorageAvailable: boolean;
};
export type RecoveryRun = {
  id: string;
  kind: "backup" | "restore";
  status: "running" | "succeeded" | "failed";
  startedAt: string;
  finishedAt?: string;
  backupId?: string | null;
  bytes?: number;
  failure?: string;
  counts?: Record<string, string>;
  archiveAvailable?: boolean;
};
export type RecoveryHistory = {
  checkedAt: string;
  latestBackup: RecoveryRun | null;
  latestVerification: RecoveryRun | null;
  recent: RecoveryRun[];
};
export type PlatformControls = {
  registrationsOpen: boolean;
  checkoutPolicy: "open" | "finish_pending" | "paused";
  maintenance: boolean;
  version: number;
};

export function updatePlatformControls(input: PlatformControls & { reason: string }) {
  return request<PlatformControls>("/api/admin/platform", {
    method: "PATCH", body: JSON.stringify(input),
  });
}
export type CreatorStatus = "active" | "suspended";
export type AdminCreator = {
  id: number;
  fullName: string;
  email: string;
  username: string;
  profilePhoto: string | null;
  status: CreatorStatus;
  createdAt: string;
};

export type AdminOverview = {
  creators: number;
  suspended: number;
  creatorEarnings: string;
  poyshaEarnings: string;
  legacySupportFees: string;
};

export type AdminEvent = { id: number; action: string; createdAt: string };
export type AuditEvent = AdminEvent & {
  actor: string | null;
  targetUserId: number | null;
  reason: string | null;
};
export type CreatorTimelineEvent = Omit<AdminEvent, "id"> & {
  id: string;
  source: "account" | "owner" | "test";
  actor: string | null;
  reason: string | null;
  amount: string | null;
  timeKnown: boolean;
};
export type FinancialRecord = {
  id: number | string;
  username: string;
  creatorName: string;
  creatorId: number;
  contributes: boolean;
  amount: string;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
  expiresAt: string | null;
  currency?: string;
  provider?: string;
  providerReference?: string | null;
  reviewAfter?: string;
  overdue?: boolean;
  reviewCodes?: string[];
};
export type PaymentFinding = {
  id: string;
  code: string;
  provider: string;
  reference: string;
  amount: string;
  currency: string;
  createdAt: string;
};
export type CreatorDetail = {
  creator: AdminCreator & { bio: string | null; about: string | null };
  moderation: AuditEvent | null;
};
export type EditableCreatorProfile = {
  fullName: string;
  username: string;
  email: string;
  bio: string | null;
  about: string | null;
  profilePhoto: string | null;
  revision: string;
};

export function updateManagedCreator(id: number, changes: Partial<Omit<EditableCreatorProfile, "revision">> & {
  revision: string;
  reason: string;
}) {
  return request<EditableCreatorProfile>(`/api/admin/creators/${id}/profile`, {
    method: "PATCH", body: JSON.stringify(changes),
  });
}

export type AdminPage<T, Cursor = number> = { rows: T[]; next: Cursor | null };
export type FinancialPage = AdminPage<FinancialRecord, string> & {
  totals: { count: number; amount: string; contributed: string; needsReview?: number };
};

export async function getFinanceCsv(path: string) {
  const response = await fetchApi(`/api/admin${path}`, { cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.message ?? "Could not export transactions.", response.status);
  }
  return response.blob();
}

export function readAdmin<T>(path: string, signal: AbortSignal) {
  return request<T>(`/api/admin${path}`, { signal, cache: "no-store" });
}

export function signInOwner(input: { email: string; password: string; code: string }) {
  return request<Owner>("/api/admin/session", { method: "POST", body: JSON.stringify(input) });
}

export type OwnerSetup = { email: string; setupKey: string; qrCode: string };

export function readOwnerSetup(inviteToken: string, signal: AbortSignal) {
  return request<OwnerSetup>("/api/admin/setup", { method: "POST", body: JSON.stringify({ inviteToken }), signal, cache: "no-store" });
}

export function completeOwnerSetup(input: { inviteToken: string; password: string; code: string }) {
  return request<Owner>("/api/admin/setup/complete", { method: "POST", body: JSON.stringify(input), cache: "no-store" });
}

export function signOutOwner() {
  return request<null>("/api/admin/logout", { method: "POST" });
}

export function changeCreatorStatus(id: number, status: CreatorStatus, reason: string) {
  return request<{ status: CreatorStatus }>(`/api/admin/creators/${id}/status`, {
    method: "PATCH", body: JSON.stringify({ status, reason }),
  });
}

export function revokeCreatorSessions(id: number, reason: string) {
  return request<{ revoked: boolean }>(`/api/admin/creators/${id}/sessions/revoke`, {
    method: "POST", body: JSON.stringify({ reason }),
  });
}
