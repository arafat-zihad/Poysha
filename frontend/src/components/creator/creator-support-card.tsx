"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Heart, LockKeyhole } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createShurjopayCheckout } from "@/src/lib/api";
import { cn } from "cn";

const PRESET_AMOUNTS = [100, 300];
const amountFormat = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });

export function CreatorSupportCard({ creatorName, username, checkoutAvailable, checkoutPaused }: {
  creatorName: string;
  username: string;
  checkoutAvailable: boolean;
  checkoutPaused: boolean;
}) {
  const [preset, setPreset] = useState<number | null>(PRESET_AMOUNTS[0]);
  const [customAmount, setCustomAmount] = useState("");
  const [isAgreed, setIsAgreed] = useState(false);
  const [notice, setNotice] = useState("");
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const total = preset ?? Number(customAmount);
  const amount = preset === null ? customAmount : String(preset);
  const validAmount = total > 0 && /^\d{1,10}(?:\.\d{1,2})?$/.test(amount);
  const formattedTotal = validAmount ? `৳${amountFormat.format(total)}` : "৳0";

  async function submitSupport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkoutAvailable || checkoutPaused || !validAmount || !isAgreed || checkoutUrl || submissionInFlight.current) return;
    const form = new FormData(event.currentTarget);
    submissionInFlight.current = true;
    setIsSubmitting(true);
    setNotice("");
    try {
      const { data } = await createShurjopayCheckout({
        username, amount, agreed: isAgreed,
        supporterName: String(form.get("supporterName") ?? ""),
        message: String(form.get("message") ?? ""),
      });
      setCheckoutUrl(data.checkoutUrl);
      if (window.self === window.top) window.location.assign(data.checkoutUrl);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not open ShurjoPay Sandbox.");
    } finally {
      submissionInFlight.current = false;
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    function restoreCheckout(event: PageTransitionEvent) {
      if (event.persisted) {
        submissionInFlight.current = false;
        setIsSubmitting(false);
        setCheckoutUrl("");
      }
    }
    window.addEventListener("pageshow", restoreCheckout);
    return () => window.removeEventListener("pageshow", restoreCheckout);
  }, []);

  return (
    <Card className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm ring-0 sm:p-6">
      <form className="grid gap-3.5" onSubmit={submitSupport} onChange={() => setCheckoutUrl("")}>
        <CardHeader className="px-0">
          <h2 id="creator-support-heading" tabIndex={-1} className="[overflow-wrap:anywhere] text-xl font-extrabold tracking-tight text-neutral-950 outline-none">
            Support {creatorName.trim().split(/\s+/)[0]}
          </h2>
        </CardHeader>

        <CardContent className="grid gap-3.5 px-0">
          <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Choose a support amount">
            {PRESET_AMOUNTS.map((amount) => (
              <Button
                key={amount}
                type="button"
                variant="outline"
                aria-pressed={preset === amount}
                className={`h-12 min-w-0 rounded-xl px-1 text-[1rem] font-bold ${
                  preset === amount
                    ? "border-[#101014] bg-[#101014] text-white hover:bg-[#101014] hover:text-white"
                    : "border-[#e8e7e2] bg-white text-[#77766f]"
                }`}
                onClick={() => {
                  setCheckoutUrl("");
                  setPreset(amount);
                  setCustomAmount("");
                }}
              >
                ৳{amountFormat.format(amount)}
              </Button>
            ))}
            <Input
              aria-label="Custom support amount in Bangladeshi taka"
              aria-invalid={preset === null && customAmount !== "" && !validAmount}
              className="h-12 rounded-xl border-[#e8e7e2] px-1 text-center text-[1rem] font-bold shadow-none placeholder:text-[#77766f]"
              inputMode="decimal"
              placeholder="Custom"
              value={customAmount}
              onChange={(event) => {
                setPreset(null);
                setCustomAmount(event.target.value);
              }}
            />
          </div>

          <div
            className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-neutral-100 px-3.5 py-2.5"
            aria-live="polite"
          >
            <span className="text-sm font-semibold text-neutral-700">
              Total support
            </span>
            <strong className="max-w-full [overflow-wrap:anywhere] text-[1.25rem] font-extrabold tabular-nums text-neutral-950">
              {formattedTotal}
            </strong>
          </div>

          <details className="group/details rounded-xl border border-neutral-200 px-3.5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-semibold text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-500 [&::-webkit-details-marker]:hidden">
              Add a name or message (optional)
              <ChevronDown className="size-4 shrink-0 group-open/details:rotate-180" aria-hidden="true" />
            </summary>
            <div className="grid gap-3 pb-3 pt-1">
              <div className="grid gap-1.5">
                <Label htmlFor="supporter-name">Name or Instagram</Label>
                <Input id="supporter-name" name="supporterName" className="h-11 rounded-lg md:text-base" maxLength={80} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="support-message">Message</Label>
                <Textarea id="support-message" name="message" className="min-h-20 resize-y rounded-lg md:text-base" maxLength={300} />
              </div>
            </div>
          </details>

          <div className="flex items-start gap-2.5 px-1 py-1">
            <Checkbox
              id="support-agreement"
              className="mt-0.5 sm:mt-0"
              checked={isAgreed}
              onCheckedChange={(checked) => {
                setCheckoutUrl("");
                setIsAgreed(checked === true);
              }}
              aria-label="Agree to the Terms, Privacy and Refund Policy"
            />
            <Label
              htmlFor="support-agreement"
              className="min-w-0 flex-1 cursor-pointer items-start text-sm font-normal leading-5 text-neutral-700"
            >
              <span className="block min-w-0">
                I have read and agree to the{" "}
                <strong className="text-neutral-950">Terms</strong>,{" "}
                <strong className="text-neutral-950">Privacy</strong> and{" "}
                <strong className="text-neutral-950">Refund Policy</strong>.
              </span>
            </Label>
          </div>

          {checkoutUrl ? (
            <a
              href={checkoutUrl}
              target="_top"
              className={cn(buttonVariants(), "creator-support-submit landing-metal-rim min-h-12 whitespace-normal rounded-full px-3 py-2 text-center text-[1rem]")}
            >
              Continue to ShurjoPay Sandbox
            </a>
          ) : (
            <Button
              type="submit"
              disabled={!checkoutAvailable || checkoutPaused || !isAgreed || !validAmount || isSubmitting}
              className="creator-support-submit landing-metal-rim min-h-12 whitespace-normal rounded-full px-3 py-2 text-center text-[1rem]"
            >
              <Heart className="size-4" aria-hidden="true" />
              <span className="[overflow-wrap:anywhere]">{isSubmitting ? "Opening checkout…" : `Support ${formattedTotal}`}</span>
            </Button>
          )}

          {notice && (
            <p
              className="m-0 rounded-lg bg-[#fff8d8] px-3 py-2.5 text-sm leading-relaxed text-[#695315]"
              role="status"
            >
              {notice}
            </p>
          )}
          {(checkoutPaused || checkoutAvailable) && (
            <p className="m-0 flex items-center justify-center gap-2 text-sm text-neutral-600">
              <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />
              {checkoutPaused ? "Support checkout is temporarily paused" : "ShurjoPay Sandbox · No money is charged"}
            </p>
          )}
          <span className="sr-only">Supporting {creatorName}</span>
        </CardContent>
      </form>
    </Card>
  );
}
