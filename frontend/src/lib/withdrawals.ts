import { request } from "./api";

export const withdrawalMethods = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  bank: "Bank transfer",
} as const;

export type WithdrawalMethod = keyof typeof withdrawalMethods;
type WithdrawalAmounts = {
  id: number;
  amount: string;
  feeAmount: string;
  payoutAmount: string;
  status: "pending" | "paid";
};
export type WithdrawalRow = WithdrawalAmounts & {
  method: WithdrawalMethod;
  createdAt: string;
  reviewedAt: string | null;
};
export type CreatorWithdrawals = {
  balances: { available: string; pending: string; paid: string; onHold: string };
  hasPending: boolean;
  pendingWithdrawal: WithdrawalAmounts | null;
  feeBasisPoints: number;
  rows: (WithdrawalRow & { accountLast4: string })[];
  next: number | null;
};
export type OwnerWithdrawal = WithdrawalRow & {
  requestedAmount: string;
  previouslyChargedAmount: string;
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
  return request<WithdrawalAmounts>("/api/creator/withdrawals", {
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

export function previewWithdrawal(amount: string, feeBasisPoints: number) {
  const [whole, fraction = ""] = amount.split(".");
  const requestedPaisa = BigInt(whole + fraction.padEnd(2, "0"));
  // Match PostgreSQL's rounding of a positive fee to the nearest paisa.
  const feePaisa = (requestedPaisa * BigInt(feeBasisPoints) + BigInt(5000)) / BigInt(10000);
  function toDecimal(paisa: bigint) {
    const digits = paisa.toString().padStart(3, "0");
    return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
  }
  return { amount, feeAmount: toDecimal(feePaisa), payoutAmount: toDecimal(requestedPaisa - feePaisa) };
}
