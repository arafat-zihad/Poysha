"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Heart, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createMockCheckout } from "@/src/lib/api";

const PRESET_AMOUNTS = [100, 300];
const amountFormat = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });

export function CreatorSupportCard({ creatorName, username, mockCheckoutEnabled, checkoutPaused }: {
  creatorName: string;
  username: string;
  mockCheckoutEnabled: boolean;
  checkoutPaused: boolean;
}) {
  const router = useRouter();
  const [preset, setPreset] = useState<number | null>(PRESET_AMOUNTS[0]);
  const [customAmount, setCustomAmount] = useState("");
  const [isAgreed, setIsAgreed] = useState(false);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const total = preset ?? Number(customAmount);
  const amount = preset === null ? customAmount : String(preset);
  const validAmount = total > 0 && /^\d{1,10}(?:\.\d{1,2})?$/.test(amount);
  const formattedTotal = validAmount ? `৳${amountFormat.format(total)}` : "৳0";

  async function submitSupport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mockCheckoutEnabled || checkoutPaused || !validAmount || !isAgreed || isSubmitting) return;
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setNotice("");
    try {
      const { data } = await createMockCheckout({
        username, amount, agreed: isAgreed,
        supporterName: String(form.get("supporterName") ?? ""),
        message: String(form.get("message") ?? ""),
      });
      // The fragment keeps the private checkout ID out of pageview URLs.
      router.push(`/checkout/mock#${data.id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not open test checkout.");
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="rounded-[26px] border-[#e8e7e2] bg-white p-5 shadow-[0_2px_3px_rgb(22_22_22/2%),0_16px_38px_rgb(22_22_16/5%)] ring-[#e8e7e2] sm:rounded-[30px] sm:p-[30px]">
      <form className="grid gap-3.5" onSubmit={submitSupport}>
        <CardHeader className="px-0 pb-2">
          <h2 className="text-[21px] font-bold tracking-[-.4px] text-neutral-950">
            Support <span className="break-words underline decoration-[#ffdd00] decoration-[2px] underline-offset-[7px]">{creatorName.trim().split(/\s+/)[0]}</span>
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
                className={`h-12 min-w-0 rounded-xl px-1 text-sm font-bold ${
                  preset === amount
                    ? "border-[#101014] bg-[#101014] text-white hover:bg-[#101014] hover:text-white"
                    : "border-[#e8e7e2] bg-white text-[#77766f]"
                }`}
                onClick={() => {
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
              className="h-12 rounded-xl border-[#e8e7e2] px-1 text-center text-sm font-bold shadow-none placeholder:text-[#77766f]"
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
            className="my-2 grid min-h-[116px] place-content-center justify-items-center gap-1 rounded-[18px] border border-[#ffe46d] bg-[#fffef7]"
            aria-live="polite"
          >
            <span className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#aaa79b]">
              Total support
            </span>
            <strong className="max-w-full break-all px-2 text-center text-[38px] font-bold tracking-[-1.5px] text-neutral-950">
              {formattedTotal}
            </strong>
          </div>

          <Label className="sr-only" htmlFor="supporter-name">
            Name or Instagram (optional)
          </Label>
          <Input
            id="supporter-name"
            name="supporterName"
            className="h-[54px] rounded-[14px] border-[#deddd6] px-[15px] text-sm shadow-none"
            placeholder="Name or @instagram (optional)"
            maxLength={80}
          />
          <Label className="sr-only" htmlFor="support-message">
            Say something nice (optional)
          </Label>
          <Textarea
            id="support-message"
            name="message"
            className="min-h-[104px] resize-y rounded-[14px] border-[#deddd6] px-[15px] py-3.5 text-sm shadow-none"
            placeholder="Say something nice..."
            maxLength={300}
          />

          <div className="mt-2 flex items-start gap-3 rounded-[10px] border border-[#ecebe6] bg-[#fbfbf9] p-3 text-[13px] leading-5 text-[#77766f] sm:items-center sm:px-4 sm:py-4 sm:text-sm">
            <Checkbox
              id="support-agreement"
              className="mt-0.5 sm:mt-0"
              checked={isAgreed}
              onCheckedChange={(checked) => setIsAgreed(checked === true)}
              aria-label="Agree to the Terms, Privacy and Refund Policy"
            />
            <Label
              htmlFor="support-agreement"
              className="min-w-0 flex-1 cursor-pointer items-start font-normal leading-5 text-[#77766f] sm:leading-relaxed"
            >
              <span className="block min-w-0">
                I have read and agree to the{" "}
                <strong className="text-neutral-950">Terms</strong>,{" "}
                <strong className="text-neutral-950">Privacy</strong> and{" "}
                <strong className="text-neutral-950">Refund Policy</strong>.
              </span>
            </Label>
          </div>

          <Button
            type="submit"
            disabled={!mockCheckoutEnabled || checkoutPaused || !isAgreed || !validAmount || isSubmitting}
            className="mt-1 flex min-h-[58px] rounded-full border-4 border-[#101014] bg-[#101014] p-1 text-white hover:bg-[#101014]"
          >
            <span className="flex min-h-10 w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#ffed9b] text-[13px] font-extrabold text-[#565347]">
              <Heart className="size-[15px] fill-[#e3b600] stroke-[#e3b600]" aria-hidden="true" />
              {isSubmitting ? "Opening checkout…" : `Support ${formattedTotal}`}
            </span>
          </Button>

          {notice && (
            <p
              className="m-0 rounded-lg bg-[#fff8d8] px-3 py-2.5 text-xs leading-relaxed text-[#695315]"
              role="status"
            >
              {notice}
            </p>
          )}
          <p className="m-0 flex items-center justify-center gap-2 text-[10px] text-[#a4a39c]">
            <LockKeyhole className="size-[13px]" aria-hidden="true" />
            {checkoutPaused ? "Support checkout is temporarily paused" : mockCheckoutEnabled ? "Test checkout · No money is charged" : "Payments coming soon"}
          </p>
          <span className="sr-only">Supporting {creatorName}</span>
        </CardContent>
      </form>
    </Card>
  );
}
