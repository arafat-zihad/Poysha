import { request } from "./api";

export const withdrawalMethods = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  bank: "Bank transfer",
} as const;

export type WithdrawalMethod = keyof typeof withdrawalMethods;
export type WithdrawalRow = {
  id: number;
  amount: string;
  method: WithdrawalMethod;
  status: "pending" | "paid";
  createdAt: string;
  reviewedAt: string | null;
};
export type CreatorWithdrawals = {
  balances: { available: string; pending: string; paid: string; onHold: string };
  hasPending: boolean;
  rows: (WithdrawalRow & { accountLast4: string })[];
  next: number | null;
};
export type OwnerWithdrawal = WithdrawalRow & {
  creator: string;
  creatorId: number;
  simulated: boolean;
  account: string;
  bank: string | null;
  reference: string | null;
};

export function getWithdrawals(before: number | null, signal: AbortSignal) {
  return request<CreatorWithdrawals>(`/api/creator/withdrawals${before ? `?before=${before}` : ""}`, {
    signal, cache: "no-store",
  });
}

export function submitWithdrawal(input: {
  amount: string; method: WithdrawalMethod; account: string; bank: string; requestKey: string;
}) {
  return request<Pick<WithdrawalRow, "id" | "status">>("/api/creator/withdrawals", {
    method: "POST", body: JSON.stringify(input),
  });
}

export function confirmWithdrawal(id: number, reference: string) {
  return request<Pick<WithdrawalRow, "id" | "status">>(`/api/admin/withdrawals/${id}/approve`, {
    method: "POST", body: JSON.stringify({ reference }),
  });
}

const taka = new Intl.NumberFormat("en-BD", {
  style: "currency", currency: "BDT", currencyDisplay: "narrowSymbol", minimumFractionDigits: 0,
});

export function withdrawalCurrency(value: string) {
  return taka.format(value as `${number}`);
}
