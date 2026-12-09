"use client";

import { Heart } from "lucide-react";
import { useState } from "react";

export function SupportPreview() {
  const [preset, setPreset] = useState<number | null>(100);
  const [custom, setCustom] = useState("");
  const amount = preset ?? Number(custom);
  const valid = amount > 0 && (preset !== null || /^\d{1,10}(?:\.\d{1,2})?$/.test(custom));
  const total = `৳${(valid ? amount : 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

  return (
    <>
      <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Preview support amount">
        {[100, 300].map((value) => (
          <button key={value} type="button" aria-pressed={preset === value}
            onClick={() => { setPreset(value); setCustom(""); }}
            className={`h-12 min-w-0 cursor-pointer rounded-xl border px-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-500 ${preset === value
              ? "border-[#101014] bg-[#101014] text-white"
              : "border-[#e8e7e2] bg-white text-[#77766f] hover:bg-neutral-100 hover:text-neutral-950"}`}>
            ৳{value}
          </button>
        ))}
        <input aria-label="Custom preview amount in taka" inputMode="decimal" placeholder="Custom"
          className="h-12 min-w-0 rounded-xl border border-[#e8e7e2] px-1 text-center text-sm placeholder:text-[#77766f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-500"
          value={custom} onChange={(event) => { setPreset(null); setCustom(event.target.value); }} />
      </div>
      <div aria-live="polite" className="grid min-h-[116px] place-content-center justify-items-center rounded-[18px] border border-[#ffe46d] bg-[#fffef7] p-3">
        <span className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#77766f]">Total support</span>
        <strong className="break-all text-center text-[38px] leading-tight tracking-tight">{total}</strong>
      </div>
      <div aria-label={`Support ${total}, preview`} className="landing-metal-rim flex min-h-12 flex-wrap items-center justify-center gap-x-2 rounded-full px-3 text-center text-sm font-bold text-[#565347] [--metal-fill:#ffed9b] [--metal-rim-width:3px]">
        <Heart className="size-4 fill-[#e3b600] stroke-[#e3b600]" aria-hidden="true" />
        <span className="break-all">Support {total}</span>
      </div>
    </>
  );
}
