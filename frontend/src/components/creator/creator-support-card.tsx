"use client";

import { useState, type FormEvent } from "react";
import { Coffee, Heart, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const COFFEE_PRICE = 50;

export function CreatorSupportCard({ creatorName }: { creatorName: string }) {
  const [quantity, setQuantity] = useState(1);
  const [isAgreed, setIsAgreed] = useState(false);
  const [notice, setNotice] = useState("");
  const total = quantity * COFFEE_PRICE;

  function submitSupport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("Checkout is not available yet. No payment has been made.");
  }

  return (
    <Card className="rounded-[26px] border-[#e8e7e2] bg-white p-5 shadow-[0_2px_3px_rgb(22_22_22/2%),0_16px_38px_rgb(22_22_16/5%)] ring-[#e8e7e2] sm:rounded-[30px] sm:p-[30px]">
      <form className="grid gap-3.5" onSubmit={submitSupport}>
        <CardHeader className="px-0 pb-2">
          <h2 className="text-[21px] font-bold tracking-[-.4px] text-neutral-950">
            Buy <span className="underline decoration-[#ffdd00] decoration-[3px] underline-offset-[7px]">Coffee</span>
          </h2>
        </CardHeader>

        <CardContent className="grid gap-3.5 px-0">
          <div
            className="flex h-[58px] items-center justify-between rounded-[15px] border border-[#e9e8e3] bg-[#fbfbf9] px-2"
            aria-label="Choose coffee quantity"
          >
            <Coffee className="size-5 text-[#9c9b95]" aria-hidden="true" />
            <span className="text-xs font-bold text-[#aaa9a3]">×</span>
            {[1, 3, 5].map((amount) => (
              <Button
                key={amount}
                type="button"
                variant="ghost"
                aria-pressed={quantity === amount}
                className={`size-11 rounded-[10px] px-0 text-sm font-bold ${
                  quantity === amount
                    ? "bg-[#101014] text-white hover:bg-[#101014] hover:text-white"
                    : "text-[#77766f] hover:bg-[#f0efea]"
                }`}
                onClick={() => setQuantity(amount)}
              >
                {amount}
              </Button>
            ))}
            <Input
              aria-label="Custom coffee quantity"
              className="h-[34px] w-11 rounded-none border-0 border-l border-[#e8e7e2] bg-transparent px-1 text-center text-[13px] font-bold shadow-none focus-visible:ring-0"
              type="number"
              min={1}
              max={99}
              value={quantity}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (Number.isFinite(value)) {
                  setQuantity(Math.max(1, Math.min(99, Math.floor(value || 1))));
                }
              }}
            />
          </div>

          <div
            className="my-1 grid min-h-[120px] place-content-center justify-items-center gap-1 rounded-[18px] border border-[#ffe46d] bg-[#fffef7]"
            aria-live="polite"
          >
            <span className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#aaa79b]">
              Total support
            </span>
            <strong className="text-[38px] font-bold tracking-[-1.5px] text-neutral-950">
              ৳{total.toLocaleString("en-BD")}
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
            disabled={!isAgreed}
            className="mt-1 flex min-h-[58px] rounded-full border-4 border-[#101014] bg-[#101014] p-1 text-white hover:bg-[#101014]"
          >
            <span className="flex min-h-10 w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#ffed9b] text-[13px] font-extrabold text-[#565347]">
              <Heart className="size-[15px] fill-[#e3b600] stroke-[#e3b600]" aria-hidden="true" />
              Support ৳{total.toLocaleString("en-BD")}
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
            Secure checkout <span className="text-[#d5d4ce]">•</span>{" "}
            Payments coming soon
          </p>
          <span className="sr-only">Supporting {creatorName}</span>
        </CardContent>
      </form>
    </Card>
  );
}
