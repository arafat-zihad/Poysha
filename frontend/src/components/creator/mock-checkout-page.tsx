"use client";

import Link from "next/link";
import { Check, CreditCard, Heart, Landmark, LoaderCircle, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { finishMockCheckout, getMockCheckout, type MockCheckout } from "@/src/lib/api";
import { cn } from "cn";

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

const secondaryAction = "h-12 rounded-full border-neutral-300 bg-neutral-50 text-neutral-800 hover:bg-neutral-100 hover:text-neutral-950";

export function MockCheckoutFlow({
  checkoutId,
  onClose,
  onSupportAgain,
  onRecorded,
  onProcessingChange,
}: {
  checkoutId?: string;
  onClose?: () => void;
  onSupportAgain?: () => void;
  onRecorded?: () => void;
  onProcessingChange?: (processing: boolean) => void;
}) {
  const [checkout, setCheckout] = useState<MockCheckout>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState<Method>("wallet");
  const [option, setOption] = useState("");
  const decisionInFlight = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const selectedMethod = methods[method];
  const amount = checkout ? `৳${amountFormat.format(Number(checkout.amount))}` : "";

  useEffect(() => {
    const controller = new AbortController();
    // Older checkout links keep the private ID in the URL fragment.
    getMockCheckout(checkoutId ?? window.location.hash.slice(1), controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setCheckout(data);
        if (data.status === "completed") onRecorded?.();
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load test checkout.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt, checkoutId, onRecorded]);

  useEffect(() => {
    if (checkout && checkout.status !== "pending") resultHeading.current?.focus();
  }, [checkout]);

  async function decide(action: "pay" | "cancel") {
    if (decisionInFlight.current || checkout?.status !== "pending" || (action === "pay" && !option)) return;
    decisionInFlight.current = true;
    setProcessing(true);
    onProcessingChange?.(true);
    setError("");
    try {
      const { data } = await finishMockCheckout(checkoutId ?? window.location.hash.slice(1), action);
      setCheckout(data);
      if (data.status === "completed") onRecorded?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not complete the test checkout.");
    } finally {
      decisionInFlight.current = false;
      setProcessing(false);
      onProcessingChange?.(false);
    }
  }

  if (checkout?.status === "completed") {
    const target = `/${encodeURIComponent(checkout.username)}#creator-support-heading`;
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <span aria-hidden="true" className="landing-metal-rim grid size-14 place-items-center rounded-full text-neutral-900 [--metal-fill:#fff2a6]">
          <Check className="size-7" />
        </span>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 ref={resultHeading} tabIndex={-1} className="text-2xl font-extrabold tracking-tight outline-none">Thank you for your support!</h2>
          <p className="mt-2 break-words text-sm leading-relaxed text-neutral-600">
            Your test support of <strong className="text-neutral-900">{amount}</strong> for{" "}
            <strong className="text-neutral-900">{checkout.creatorName}</strong> was recorded.
          </p>
          <p className="mt-1 text-sm text-neutral-600">No money was charged.</p>
        </div>
        <div className="mt-2 grid w-full gap-2">
          {onClose ? (
            <>
              <Button type="button" className="creator-support-submit landing-metal-rim h-12 rounded-full" onClick={onSupportAgain ?? onClose}>
                <Heart aria-hidden="true" /> Support again
              </Button>
              <Button
                type="button"
                variant="outline"
                className={secondaryAction}
                onClick={onClose}
              >
                <span className="font-semibold">Done</span>
              </Button>
            </>
          ) : (
            <Link href={target} className={cn(buttonVariants(), "creator-support-submit landing-metal-rim h-12 rounded-full")}>
              <Heart aria-hidden="true" /> Support again
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (checkout?.status === "cancelled" || checkout?.status === "expired") {
    return (
      <div className="grid gap-3">
        <h2 ref={resultHeading} tabIndex={-1} className="text-xl font-extrabold outline-none">
          {checkout.status === "cancelled" ? "Checkout cancelled" : "Checkout expired"}
        </h2>
        <p className="text-sm text-neutral-600">You can return to the creator page to start a new test checkout.</p>
        {onClose ? (
          <Button type="button" variant="outline" className="mt-2 h-11 rounded-full" onClick={onClose}>Back to support</Button>
        ) : (
          <Link href={`/${encodeURIComponent(checkout.username)}#creator-support-heading`} className={cn(buttonVariants({ variant: "outline" }), "mt-2 h-11 rounded-full")}>
            Return to creator page
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="pr-8">
        <h2 className="text-xl font-extrabold tracking-tight">Poysha checkout</h2>
        {checkout && <p className="mt-1 break-words text-sm text-neutral-600">Supporting {checkout.creatorName}</p>}
      </div>
      {loading && (
        <p role="status" className="flex items-center gap-2 text-sm text-neutral-600">
          <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Loading checkout…
        </p>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {checkout?.status === "pending" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-neutral-100 px-4 py-3">
            <span className="text-sm font-semibold text-neutral-700">Total · no fees</span>
            <strong className="max-w-full [overflow-wrap:anywhere] text-xl tabular-nums">{amount}</strong>
          </div>
          <fieldset disabled={processing} className="grid min-w-0 gap-3">
            <legend className="mb-2 text-sm font-semibold">Choose a payment method</legend>
            <div role="group" aria-label="Payment categories" className="grid grid-cols-3 gap-2">
              {(Object.keys(methods) as Method[]).map((key) => {
                const { icon: MethodIcon, label } = methods[key];
                return (
                  <Button key={key} type="button" variant="outline" aria-pressed={key === method}
                    className="h-auto min-h-14 min-w-0 flex-col gap-1.5 rounded-xl px-1 py-2 text-center text-xs whitespace-normal aria-pressed:border-amber-300 aria-pressed:bg-amber-50"
                    onClick={() => { if (key !== method) { setMethod(key); setOption(""); } }}>
                    <MethodIcon aria-hidden="true" className="size-4" />
                    {label}
                  </Button>
                );
              })}
            </div>
            <div role="group" aria-label={selectedMethod.label} className="grid grid-cols-2 gap-2">
              {selectedMethod.options.map((name) => (
                <Button key={name} type="button" variant="outline" aria-pressed={option === name}
                  className="h-10 min-w-0 rounded-xl px-1 text-center text-xs whitespace-normal aria-pressed:border-neutral-900 aria-pressed:bg-neutral-100"
                  onClick={() => setOption(name)}>
                  {name}
                </Button>
              ))}
            </div>
          </fieldset>
          <p className="text-xs leading-relaxed text-neutral-600">No payment details are needed. No money will be charged.</p>
          <div className="grid gap-1.5">
            <Button type="button" disabled={processing || !option} onClick={() => void decide("pay")}
              className="creator-support-submit landing-metal-rim min-h-12 rounded-full whitespace-normal">
              {processing && <LoaderCircle className="motion-safe:animate-spin" aria-hidden="true" />}
              {processing ? "Processing…" : `Confirm support · ${amount}`}
            </Button>
            <Button type="button" variant="outline" disabled={processing} onClick={() => void decide("cancel")} className={secondaryAction}>
              <span className="font-semibold">Cancel checkout</span>
            </Button>
          </div>
        </>
      )}
      {!loading && !checkout && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => {
            setError("");
            setLoading(true);
            setAttempt((value) => value + 1);
          }}>Retry</Button>
          {onClose ? (
            <Button type="button" variant="ghost" onClick={onClose}>Back to support</Button>
          ) : (
            <Link href="/" className={buttonVariants({ variant: "ghost" })}>Poysha home</Link>
          )}
        </div>
      )}
    </div>
  );
}

export function MockCheckoutPage() {
  return (
    <main className="min-h-screen bg-[#fafaf8] px-4 py-8 text-neutral-950 sm:py-16">
      <Card className="mx-auto w-full max-w-[480px] rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm ring-0 sm:p-7">
        <h1 className="sr-only">Test checkout</h1>
        <MockCheckoutFlow />
      </Card>
    </main>
  );
}
