"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock3, Wallet } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardSectionHeading } from "./dashboard-section-heading";
import { getWithdrawals, previewWithdrawal, submitWithdrawal, withdrawalCurrency, withdrawalMethods,
  type CreatorWithdrawals, type WithdrawalMethod } from "@/src/lib/withdrawals";

const date = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const card = "gap-0 rounded-2xl border border-neutral-200 bg-white shadow-sm ring-0";
const field = "h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-base md:text-base";

function latinDigits(value: string) {
  return value.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - "০".charCodeAt(0)));
}

function requestKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (byte, index) =>
    ([4, 6, 8, 10].includes(index) ? "-" : "") + byte.toString(16).padStart(2, "0")).join("");
}

export function CreatorWithdrawalsPanel({ homeHref }: { homeHref: string }) {
  const [result, setResult] = useState<{ data: CreatorWithdrawals; before: number | null; version: number }>();
  const [before, setBefore] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<WithdrawalMethod>("bkash");
  const [account, setAccount] = useState("");
  const [bank, setBank] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [accountTouched, setAccountTouched] = useState(false);
  const intent = useRef<{ fields: string; key: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const { data } = await getWithdrawals(before, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ data, before, version });
          setLoadError(false);
        }
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 10_000);
      }
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [before, version]);

  const data = result?.data;
  const history = result?.before === before && result.version === version ? result.data : undefined;
  const refreshingBalance = !!data && result.version !== version;
  const pending = !!data?.hasPending;
  const cleanAmount = latinDigits(amount).trim();
  const digits = latinDigits(account).replace(/[\s-]/g, "");
  const destination = method === "bank" ? digits : digits.replace(/^(?:\+?880)(?=1\d{9}$)/, "0");
  const validAmount = /^\d{1,12}(?:\.\d{1,2})?$/.test(cleanAmount) && Number(cleanAmount) > 0;
  const noBalance = !!data && Number(data.balances.available) === 0;
  const blocked = !data || loadError || busy || refreshingBalance || pending || noBalance;
  const amountError = !validAmount ? "Enter an amount greater than zero with up to two decimal places." :
    Number(cleanAmount) > Number(data?.balances.available ?? 0) ? "That amount exceeds your available balance." : "";
  const summary = pending ? data?.pendingWithdrawal : data && validAmount
    ? previewWithdrawal(cleanAmount, data.feeBasisPoints) : null;
  const bankError = method === "bank" && !bank.trim() ? "Enter the bank name." : "";
  const accountError = method === "bank"
    ? (/^\d{6,32}$/.test(destination) ? "" : "Enter a bank account number with 6 to 32 digits.")
    : (/^01\d{9}$/.test(destination) ? "" : `Enter a valid ${withdrawalMethods[method]} number with 11 digits starting with 01.`);
  const visibleAccountError = (showValidation || (accountTouched && !!account)) ? accountError : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    setShowValidation(true);
    if (amountError || bankError || accountError) {
      const fieldId = amountError ? "withdraw-amount" : bankError ? "withdraw-bank" : "withdraw-account";
      event.currentTarget.querySelector<HTMLInputElement>(`#${fieldId}`)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const input = { amount: cleanAmount, method, account: destination, bank: bank.trim() };
    const fields = JSON.stringify(input);
    try {
      if (intent.current?.fields !== fields) intent.current = { fields, key: requestKey() };
      const result = await submitWithdrawal({ ...input, requestKey: intent.current.key });
      intent.current = null;
      setNotice(result.data.status === "pending" ? "Withdrawal requested. We’ll update its status here after review." : "This withdrawal has already been paid.");
      setAmount("");
      setAccount("");
      setBank("");
      setBefore(null);
      setShowValidation(false);
      setAccountTouched(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not request a withdrawal.");
    } finally {
      setVersion(value => value + 1);
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="withdraw-title" className="grid gap-5 sm:gap-6">
      <DashboardSectionHeading
        id="withdraw-title"
        title="Withdraw funds"
        description="Request a payout to your mobile wallet or bank account."
        action={
          <Link href={homeHref} className={buttonVariants({ variant: "outline", className: "h-10" })}>
            <ArrowLeft aria-hidden="true" /> Dashboard
          </Link>
        }
      />
      <dl className="grid gap-3 sm:grid-cols-3">
        {([
          ["available", "Available now"],
          ["pending", "Pending approval"],
          ["paid", "Paid"],
        ] as const).map(([key, label]) => (
          <div key={key} className={`min-w-0 rounded-2xl px-4 py-3 sm:px-5 sm:py-4 ${
            key === "available" ? "landing-metal-rim" : "border-2 border-neutral-200 bg-white"
          }`}>
            <dt className="text-sm font-semibold text-neutral-700">{label}</dt>
            <dd className="mt-1 break-words text-[1.75rem] font-bold tracking-tight tabular-nums sm:text-[2rem]">{data ? withdrawalCurrency(data.balances[key]) : "—"}</dd>
          </div>
        ))}
      </dl>
      {!!data && Number(data.balances.onHold) > 0 && <p className="text-sm text-neutral-600">{withdrawalCurrency(data.balances.onHold)} in earnings on hold</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {loadError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-800">
        {data ? "Showing the last loaded balances. Refresh to request a withdrawal." : "Could not load withdrawals."}
        <Button variant="outline" onClick={() => {
          setLoadError(false);
          setVersion(value => value + 1);
        }}>Retry withdrawals</Button>
      </div>}
      <form noValidate onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Card className={card}>
          <CardContent className="px-5 sm:px-6">
            <fieldset disabled={blocked} className="grid min-w-0 gap-6">
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="withdraw-amount" className="text-sm font-semibold">Withdrawal amount</Label>
                  <Button type="button" variant="outline" className="bg-white" onClick={() => setAmount(data?.balances.available ?? "")}>Withdraw all</Button>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-neutral-300 bg-neutral-50 px-4 text-2xl font-bold tabular-nums focus-within:border-neutral-600">
                  <span aria-hidden="true" className="text-neutral-500">৳</span>
                  <Input id="withdraw-amount" value={amount} onChange={event => setAmount(event.target.value)}
                    inputMode="decimal" placeholder="0.00" maxLength={16}
                    aria-invalid={showValidation && !!amountError} aria-describedby={showValidation && amountError ? "withdraw-amount-error" : undefined}
                    className="h-14 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" />
                </div>
                {showValidation && amountError && <p id="withdraw-amount-error" role="alert" className="text-sm text-red-800">{amountError}</p>}
              </div>
              <div className="grid gap-3 border-t border-neutral-200 pt-5">
                <Label htmlFor="withdraw-method" className="text-sm font-semibold">Payout destination</Label>
                <select id="withdraw-method" className={field} value={method} onChange={event => {
                  setMethod(event.target.value as WithdrawalMethod);
                  setAccount("");
                  setAccountTouched(false);
                }}>
                  {Object.entries(withdrawalMethods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {method === "bank" && <div className="grid gap-2"><Label htmlFor="withdraw-bank">Bank name</Label>
                  <Input id="withdraw-bank" maxLength={100} value={bank} onChange={event => setBank(event.target.value)}
                    aria-invalid={showValidation && !!bankError} aria-describedby={showValidation && bankError ? "withdraw-bank-error" : undefined} className={field} />
                  {showValidation && bankError && <p id="withdraw-bank-error" role="alert" className="text-sm text-red-800">{bankError}</p>}
                </div>}
                <div className="grid gap-2"><Label htmlFor="withdraw-account">{method === "bank" ? "Account number" : `${withdrawalMethods[method]} number`}</Label>
                  <Input id="withdraw-account" type={method === "bank" ? "text" : "tel"} inputMode={method === "bank" ? "numeric" : "tel"}
                    maxLength={method === "bank" ? 48 : 24} placeholder={method === "bank" ? "Account number" : "01XXXXXXXXX"}
                    aria-describedby="withdraw-account-hint" aria-invalid={!!visibleAccountError}
                    value={account} onBlur={() => setAccountTouched(true)} onChange={event => setAccount(event.target.value)} className={field} />
                  <p id="withdraw-account-hint" role={visibleAccountError ? "alert" : undefined}
                    className={`text-sm ${visibleAccountError ? "text-red-800" : "text-neutral-600"}`}>
                    {visibleAccountError || (method === "bank" ? "Enter the account number." : "Use a Bangladesh mobile number starting with 01.")}
                  </p>
                </div>
              </div>
            </fieldset>
          </CardContent>
        </Card>
        <Card className="landing-metal-rim gap-0 rounded-2xl py-5 text-white shadow-sm ring-0 [--metal-fill:var(--ink)]">
          <CardContent className="grid gap-4 px-5 sm:px-6">
            <div className="flex items-center gap-2 text-sm text-neutral-300">
              {pending ? <Clock3 className="size-4" aria-hidden="true" /> : <Wallet className="size-4" aria-hidden="true" />}
              <h2 className="font-semibold text-white">Withdrawal summary</h2>
            </div>
            <dl className="grid gap-2.5 text-sm text-neutral-300">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <dt>Requested amount</dt>
                <dd className="tabular-nums text-white">{withdrawalCurrency(summary?.amount ?? "0")}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <dt>Platform cost{data && !pending ? ` (${data.feeBasisPoints / 100}%)` : ""}</dt>
                <dd className="tabular-nums text-white">
                  {summary && Number(summary.feeAmount) > 0 ? "−" : ""}{withdrawalCurrency(summary?.feeAmount ?? "0")}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-neutral-700 pt-3 text-white">
                <dt className="font-semibold">Total payout</dt>
                <dd className="break-all text-2xl font-bold tracking-tight tabular-nums">{withdrawalCurrency(summary?.payoutAmount ?? "0")}</dd>
              </div>
            </dl>
            <Button type="submit" disabled={blocked} className="landing-metal-rim dashboard-payout-action h-12 w-full rounded-xl text-base font-semibold">
              {busy ? "Submitting…" : refreshingBalance && !loadError ? "Updating balance…" : pending ? "Pending approval" : "Withdraw"}
              {!blocked && <ArrowRight aria-hidden="true" />}
            </Button>
            {pending && <p role="status" className="text-sm text-neutral-300">Your request is in the owner’s approval queue.</p>}
            {noBalance && !pending && !refreshingBalance && <p className="text-sm text-neutral-300">You have no funds available to withdraw.</p>}
            {!data && !loadError && <p role="status" className="text-sm text-neutral-300">Loading your balance…</p>}
            {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
          </CardContent>
        </Card>
      </form>
      <Card className={card}>
        <CardContent className="grid gap-3 px-5 sm:px-7">
          <h2 className="text-xl font-semibold">Withdrawal history</h2>
          {history?.rows.length ? <ul className="divide-y divide-neutral-200">
            {history.rows.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><p className="font-medium">{withdrawalMethods[row.method]} · •••• {row.accountLast4}</p>
                <p className="text-sm text-neutral-600">{date.format(new Date(row.createdAt))}</p></div>
              <div className="text-right"><p className="font-semibold">{withdrawalCurrency(row.payoutAmount)}</p>
                <p className="text-sm text-neutral-600">{row.status === "paid" ? "Paid" : "Pending approval"}</p></div>
            </li>)}
          </ul> : <p role="status" className="text-sm text-neutral-600">{history ? "No withdrawals on this page." : loadError ? "History unavailable." : "Loading withdrawal history…"}</p>}
          <div className="flex flex-wrap gap-2">
            {before !== null && <Button variant="outline" onClick={() => { setLoadError(false); setBefore(null); }}>First page</Button>}
            {history?.next && <Button variant="outline" onClick={() => { setLoadError(false); setBefore(history.next); }}>Older withdrawals</Button>}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
