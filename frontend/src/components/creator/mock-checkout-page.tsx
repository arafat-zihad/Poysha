"use client";

import Link from "next/link";
import { CheckCircle2, CreditCard, FlaskConical, Landmark, LoaderCircle, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { finishMockCheckout, getMockCheckout, type MockCheckout } from "@/src/lib/api";

const amountFormat = new Intl.NumberFormat("en-BD", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const methods = {
  wallet: { label: "Mobile wallet", icon: Smartphone, options: ["bKash", "Nagad", "Upay", "Rocket"] },
  card: { label: "Card", icon: CreditCard, options: ["Debit card", "Credit card"] },
  bank: { label: "Bank transfer", icon: Landmark, options: ["Online banking"] },
} as const;
type Method = keyof typeof methods;

const checkoutStatus = {
  pending: "Confirm test payment",
  completed: "Test payment complete",
  cancelled: "Test payment cancelled",
  expired: "Test checkout expired",
};

export function MockCheckoutPage() {
  const [checkout, setCheckout] = useState<MockCheckout>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState<Method>("wallet");
  const [option, setOption] = useState("");
  const selectedMethod = methods[method];
  const OptionIcon = selectedMethod.icon;
  const amount = checkout ? `৳${amountFormat.format(Number(checkout.amount))}` : "—";

  useEffect(() => {
    const controller = new AbortController();
    getMockCheckout(window.location.hash.slice(1), controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setCheckout(data);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load test checkout.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  async function decide(action: "pay" | "cancel") {
    if (processing || checkout?.status !== "pending") return;
    setProcessing(true);
    setError("");
    try {
      const { data } = await finishMockCheckout(window.location.hash.slice(1), action);
      setCheckout(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete the test checkout.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-3 py-5 text-slate-900 sm:px-6 sm:py-8 lg:px-10">
      <Card className="mx-auto w-full max-w-[1320px] gap-0 rounded-2xl border border-slate-200/80 bg-white py-0 shadow-lg shadow-slate-900/5 ring-0">
        <div className="grid lg:grid-cols-2">
          <section aria-labelledby="checkout-summary" className="min-w-0 border-b border-slate-200 p-5 sm:p-8 lg:border-b-0 lg:border-r lg:p-10">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ffdf00] text-lg font-black text-neutral-950">P</span>
                <div className="min-w-0">
                  <h1 id="checkout-summary" className="text-lg font-bold tracking-tight">Poysha checkout</h1>
                  {checkout && <p className="break-words text-sm text-slate-600">Supporting {checkout.creatorName}</p>}
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                <FlaskConical aria-hidden="true" className="size-3.5" /> Test mode
              </span>
            </header>

            <div className="mt-6 rounded-2xl border border-slate-200/70 bg-slate-100 px-5 py-5 sm:mt-8 sm:px-6">
              <p className="text-sm font-semibold text-slate-600">You are paying</p>
              <p className="mt-2 break-all text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{amount}</p>
            </div>

            <dl className="mt-5 grid gap-4 text-sm sm:text-base">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Subtotal</dt>
                <dd className="text-right font-medium tabular-nums">{amount}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Convenience fee</dt>
                <dd className="text-right font-medium tabular-nums">{checkout ? "৳0.00" : "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-5 font-semibold">
                <dt>Total amount</dt>
                <dd className="text-right tabular-nums">{amount}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="checkout-payment" className="min-w-0 p-5 sm:p-8 lg:p-10">
            <h2 id="checkout-payment" className="text-xl font-bold tracking-tight">
              {checkout?.status === "pending" ? "Choose a test payment method" : checkout ? checkoutStatus[checkout.status] : "Test payment"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">This checkout uses test funds. No payment details are needed.</p>

            {loading && (
              <p role="status" className="mt-6 flex items-center gap-2 text-slate-600">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Loading checkout…
              </p>
            )}
            {error && (
              <div role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </div>
            )}

            {checkout?.status === "pending" && (
              <>
                <div role="group" aria-label="Payment categories" className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
                  {(Object.keys(methods) as Method[]).map((key) => {
                    const { icon: MethodIcon, label } = methods[key];
                    return (
                      <Button key={key} type="button" variant="outline" aria-pressed={key === method} disabled={processing}
                        className={`h-auto min-h-[76px] min-w-0 flex-col gap-2 rounded-xl px-1 py-3 text-center text-xs whitespace-normal sm:text-sm ${key === method ? "border-amber-300 bg-[#ffdf00] font-semibold text-neutral-950 hover:bg-[#ffe64d]" : "border-slate-200 text-slate-700"}`}
                        onClick={() => { if (key !== method) { setMethod(key); setOption(""); } }}>
                        <MethodIcon aria-hidden="true" className="size-5" />
                        {label}
                      </Button>
                    );
                  })}
                </div>

                <fieldset className="mt-6 min-w-0" disabled={processing}>
                  <legend className="text-sm font-semibold">Pay with {selectedMethod.label.toLowerCase()}</legend>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                    {selectedMethod.options.map((name) => (
                      <Button key={name} type="button" variant="outline" aria-pressed={option === name}
                        className={`h-auto min-h-20 min-w-0 flex-col gap-2 rounded-xl px-1 py-3 text-center text-xs whitespace-normal ${option === name ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 text-slate-700"}`}
                        onClick={() => setOption(name)}>
                        <OptionIcon aria-hidden="true" className="size-5" />
                        {name}
                      </Button>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-7 grid gap-2">
                  <Button type="button" disabled={processing || !option} onClick={() => void decide("pay")}
                    className="h-12 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800">
                    {processing && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                    {processing ? "Processing…" : `Simulate payment · ${amount}`}
                  </Button>
                  <Button type="button" variant="ghost" disabled={processing} onClick={() => void decide("cancel")} className="h-10 text-slate-600">
                    Cancel checkout
                  </Button>
                </div>
              </>
            )}

            {checkout && checkout.status !== "pending" && (
              <div className="mt-6 grid gap-4">
                {checkout.status === "completed" && (
                  <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" /> Your simulated support was recorded.
                  </p>
                )}
                <Button nativeButton={false} render={<Link href={`/${encodeURIComponent(checkout.username)}`} />} className="h-11 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800">
                  Return to creator page
                </Button>
              </div>
            )}
            {!loading && !checkout && (
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => {
                  setError("");
                  setLoading(true);
                  setAttempt((value) => value + 1);
                }}>Retry</Button>
                <Button variant="ghost" nativeButton={false} render={<Link href="/" />}>Poysha home</Button>
              </div>
            )}
          </section>
        </div>
      </Card>
    </main>
  );
}
