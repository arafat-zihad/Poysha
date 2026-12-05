"use client";

import Link from "next/link";
import { Check, Heart, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { verifyShurjopaySandbox, type ShurjopayCheckout } from "@/src/lib/api";
import { cn } from "cn";

const amountFormat = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
});

const headings = {
  pending: "Payment pending",
  completed: "Thank you for your support!",
  cancelled: "Payment declined or cancelled",
  expired: "Checkout expired",
};

export function ShurjopayCheckoutResult() {
  const [checkout, setCheckout] = useState<ShurjopayCheckout>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    const controller = new AbortController();
    verifyShurjopaySandbox(id, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setCheckout(data);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Could not check the payment status.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (checkout && checkout.status !== "pending") heading.current?.focus();
  }, [checkout]);

  const target = checkout ? `/${encodeURIComponent(checkout.username)}#creator-support-heading` : "/";
  const completed = checkout?.status === "completed";

  return (
    <main className="min-h-screen bg-[#fafaf8] px-4 py-8 text-neutral-950 sm:py-16">
      <Card className="mx-auto grid w-full max-w-[480px] gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm ring-0 sm:p-7">
        {completed && (
          <span aria-hidden="true" className="landing-metal-rim mx-auto grid size-14 place-items-center rounded-full text-neutral-900 [--metal-fill:#fff2a6]">
            <Check className="size-7" />
          </span>
        )}
        <h1 ref={heading} tabIndex={-1} className="text-center text-2xl font-extrabold tracking-tight outline-none">
          {checkout ? headings[checkout.status] : "ShurjoPay checkout"}
        </h1>
        {loading && (
          <p role="status" className="flex items-center justify-center gap-2 text-sm text-neutral-600">
            <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Checking payment status…
          </p>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {completed && checkout && (
          <p className="text-center text-sm leading-relaxed text-neutral-600 [overflow-wrap:anywhere]">
            ShurjoPay verified your sandbox payment of <strong>{amountFormat.format(Number(checkout.amount))}</strong>
            {" "}for <strong>{checkout.creatorName}</strong>. No money was charged.
          </p>
        )}
        {checkout?.status === "pending" && !loading && !error && (
          <p role="status" className="text-center text-sm text-neutral-600">ShurjoPay has yet to confirm this payment.</p>
        )}
        {!loading && (error || checkout?.status === "pending") && (
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => {
            setError("");
            setLoading(true);
            setAttempt((value) => value + 1);
          }}>
            Check payment status
          </Button>
        )}
        {!loading && (
          <Link href={target} className={cn(buttonVariants({ variant: completed ? "default" : "outline" }),
            "min-h-11 rounded-full", completed && "creator-support-submit landing-metal-rim")}>
            {completed ? <><Heart aria-hidden="true" /> Support again</> : checkout ? "Return to creator page" : "Poysha home"}
          </Link>
        )}
      </Card>
    </main>
  );
}
