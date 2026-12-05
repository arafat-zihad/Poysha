"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Avatar } from "@base-ui/react/avatar";
import { Heart, Link2, Mic, Minus, Palette, PenLine, Plus, Share2, Video, Wallet, Zap } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useState } from "react";
import { joinUrl } from "@/src/lib/join-url";

const Arrow = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-none stroke-current stroke-[2]">
    <path d="M4 10h11M11 5l5 5-5 5" />
  </svg>
);

function SupportPreview() {
  const [preset, setPreset] = useState<number | null>(100);
  const [custom, setCustom] = useState("");
  const amount = preset ?? Number(custom);
  const valid = amount > 0 && (preset !== null || /^\d{1,10}(?:\.\d{1,2})?$/.test(custom));
  const total = `৳${(valid ? amount : 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

  return (
    <Card className="landing-metal-rim w-full max-w-[390px] gap-5 rounded-[26px] p-5 text-neutral-950 shadow-lg ring-0 sm:rounded-[30px] sm:p-7">
      <h3 className="text-[21px] font-bold tracking-tight">
        Support <span className="underline decoration-[#ffdd00] decoration-2 underline-offset-[7px]">Aarav</span>
      </h3>
      <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Preview support amount">
        {[100, 300].map((value) => (
          <Button key={value} type="button" variant="outline" aria-pressed={preset === value}
            onClick={() => { setPreset(value); setCustom(""); }}
            className={`h-12 min-w-0 rounded-xl px-1 text-sm ${preset === value
              ? "border-[#101014] bg-[#101014] text-white hover:bg-[#101014] hover:text-white"
              : "border-[#e8e7e2] bg-white text-[#77766f]"}`}>
            ৳{value}
          </Button>
        ))}
        <Input aria-label="Custom preview amount in taka" inputMode="decimal" placeholder="Custom"
          className="h-12 rounded-xl border-[#e8e7e2] px-1 text-center text-sm placeholder:text-[#77766f]"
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
    </Card>
  );
}

export function PoyshaLanding() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const signupHref = joinUrl(username);

  const faqs = [
    ["How do supporters pay?", "Supporters can pay with bKash, Nagad, Rocket, or cards. Poysha shows the available options on your support page."],
    ["How quickly can I receive my money?", "You can request a withdrawal directly to your mobile wallet. Processing times depend on the payment provider and verification status."],
    ["Does my audience need a Poysha account?", "No. Anyone can open your page and support you in a few taps, without creating an account."],
    ["Is Poysha free to start?", "Yes, you can create your page and start sharing it for free."],
  ];

  return (
    <>
      <nav className="site-nav">
        <div className="nav-inner">
          <Link href="/" className="brand" aria-label="Poysha home">
            <Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} />
            <span>Poysha</span>
          </Link>
          <div className="nav-actions">
            <Link href="/login" className="nav-login">Log in</Link>
            <Link href={signupHref} prefetch={false} className="nav-signup landing-metal-rim">Sign up</Link>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="mb-6 flex flex-col items-center gap-2.5">
          <div aria-hidden="true" className="flex -space-x-2">
            {[
              { Icon: Palette, tone: "bg-amber-100 text-amber-950" },
              { Icon: Video, tone: "bg-sky-100 text-sky-950" },
              { Icon: Mic, tone: "bg-emerald-100 text-emerald-950" },
            ].map(({ Icon, tone }) => (
              <Avatar.Root key={tone} data-slot="avatar" className="landing-metal-rim grid size-9 shrink-0 place-items-center overflow-hidden rounded-full shadow-sm">
                <Avatar.Fallback data-slot="avatar-fallback" className={`grid size-full place-items-center rounded-full ${tone}`}>
                  <Icon className="size-4" strokeWidth={1.75} />
                </Avatar.Fallback>
              </Avatar.Root>
            ))}
          </div>
          <p className="text-sm font-semibold text-neutral-600">For Bangladeshi creators</p>
        </div>
        <h1>Start earning from <span className="hero-emphasis">creativity</span></h1>
        <p className="hero-copy">The simplest way for Bangladeshi creators to accept support. Receive one-time payments and withdraw to your local wallet.</p>
        <form action="/join" className="username-form" onSubmit={(event) => {
          event.preventDefault();
          const user = String(new FormData(event.currentTarget).get("user") ?? "");
          router.push(joinUrl(user));
        }}>
          <label className="username-box">
            <span>poysha.bd/</span>
            <input name="user" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="username" aria-label="Username" />
          </label>
          <button type="submit" className="hero-button landing-metal-rim">Start my Page <Arrow /></button>
        </form>
      </section>

      <section className="how-section relative">
        <Separator className="absolute inset-x-0 top-0 mx-auto max-w-[1180px] bg-gradient-to-r from-transparent via-amber-200 to-transparent data-horizontal:w-[calc(100%-2rem)]" />
        <div className="section-eyebrow">How it works</div>
        <h2 className="section-title">From zero to earning in 3 simple steps.</h2>
        <ol className="steps-grid list-none p-0">
          {[
            { number: "01", Icon: PenLine, color: "bg-[#ffed83] text-amber-950", title: "Create your Page", copy: <>Claim your unique username (e.g., poysha.bd/<strong>{username || "rafsan"}</strong>) and set up your profile.</> },
            { number: "02", Icon: Link2, color: "bg-sky-100 text-sky-950", title: "Share your Link", copy: "Add your Poysha link to Facebook, YouTube, Instagram, or anywhere your audience follows you." },
            { number: "03", Icon: Wallet, color: "bg-emerald-100 text-emerald-950", title: "Get Paid", copy: "Your supporters pay with local payment methods. You withdraw directly to your mobile wallet." },
          ].map(({ number, Icon, color, title, copy }) => (
            <li key={number} className="min-w-0">
              <Card className="landing-metal-rim h-full gap-5 rounded-[26px] px-6 py-6 text-left shadow-sm ring-0 sm:px-7 sm:py-7">
                <CardHeader className="flex flex-row items-center justify-between gap-3 p-0">
                  <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${color}`}>
                    <Icon aria-hidden="true" className="size-6" strokeWidth={1.75} />
                  </span>
                  <span aria-hidden="true" className="text-5xl font-extrabold leading-none tracking-tight text-neutral-200">
                    {number}
                  </span>
                </CardHeader>
                <CardContent className="p-0">
                  <h3 className="text-xl font-bold tracking-tight text-neutral-950">{title}</h3>
                  <p className="mt-2.5 break-words text-sm leading-relaxed text-neutral-600 sm:text-base">{copy}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="support-section">
        <div className="support-copy">
          <div className="section-eyebrow">Simple &amp; fun</div>
          <h2 className="section-title">Support from your biggest fans.</h2>
          <p>Give your audience a simple way to send one-time support and leave a message with it.</p>
        </div>
        <div className="support-card-wrap p-3 sm:p-6">
          <SupportPreview />
        </div>
      </section>

      <section className="feature-section">
        <div className="feature-heading">
          <div className="section-eyebrow">Your page</div>
          <h2 className="section-title">Everything you need. <span>Nothing you don&apos;t.</span></h2>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <div className="profile-preview-stage landing-metal-rim m-[18px] grid h-[300px] place-items-center rounded-[10px] px-3 sm:px-5 min-[761px]:h-[330px]">
              <Card className="relative grid w-full max-w-[460px] grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border border-[#e8e7e2] bg-white p-4 text-left text-neutral-950 shadow-sm ring-0 sm:gap-4 sm:p-6">
                <div aria-hidden="true" className="grid size-12 place-items-center rounded-full border-[3px] border-white bg-[#ffdf00] text-lg font-extrabold shadow-sm ring-1 ring-neutral-200 sm:size-[72px] sm:text-2xl">S</div>
                <div className="min-w-0 pt-0.5 sm:pt-1">
                  <p className="pr-5 text-lg font-extrabold leading-tight tracking-tight sm:text-2xl">Sadia</p>
                  <p className="mt-1 text-xs text-[#77766f] sm:text-sm">is accepting support.</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e7e5df] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#55544f]">
                      <span aria-hidden="true">🇧🇩</span> Bangladesh
                    </span>
                    <span className="rounded-full border border-[#ffe66c] bg-[#fffdf3] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#8d5b00]">1 supporter</span>
                  </div>
                </div>
                <Share2 aria-hidden="true" className="absolute right-3 top-3 size-3.5 text-neutral-500 sm:right-4 sm:top-4" />
              </Card>
            </div>
            <div className="feature-copy"><span>01</span><h3>Creator Profile</h3><p>A focused page that brings your bio, work, and support button together.</p></div>
          </article>
          <article className="feature-card yellow-card">
            <div className="payment-preview landing-metal-rim">
              <span>Support received</span><strong>৳2,500</strong>
              <div className="payment-methods"><b>bKash</b><b>Nagad</b><b>Rocket</b></div>
            </div>
            <div className="feature-copy"><span>02</span><h3>Local Payments</h3><p>Accept support with the payment methods people in Bangladesh already use.</p></div>
          </article>
        </div>
      </section>

      <section className="border-b border-amber-100 bg-[#fffbed] px-4 py-14 sm:px-6 sm:py-20">
        <header className="text-center">
          <div className="section-eyebrow">For creators</div>
          <h2 className="section-title">Built for your everyday creative work.</h2>
        </header>
        <div className="mx-auto mt-8 grid max-w-[1180px] gap-4 md:grid-cols-3">
          {[
            { Icon: Link2, title: "Easy to share", copy: "Use one memorable link everywhere." },
            { Icon: Zap, title: "Quick setup", copy: "Set up your page in minutes." },
            { Icon: Heart, title: "Direct support", copy: "Receive one-time support from your audience." },
          ].map(({ Icon, title, copy }) => (
            <Card key={title} className="landing-metal-rim gap-4 rounded-3xl px-6 py-6 text-neutral-950 shadow-sm ring-0">
              <span className="grid size-10 place-items-center rounded-xl bg-[#fff1a8] text-neutral-900">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold tracking-tight">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600">{copy}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="landing-faq-title" className="bg-white px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <header className="mb-9 text-center sm:mb-14">
            <h2 id="landing-faq-title" className="section-title">
              Got questions? We&apos;ve got answers.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">Everything you need to know about getting started on Poysha.</p>
          </header>
          <Accordion className="gap-3 sm:gap-4">
            {faqs.map(([question, answer]) => (
              <AccordionItem value={question} key={question} className="rounded-2xl bg-slate-50 not-last:border-b-0">
                <AccordionTrigger className="min-h-[64px] items-center gap-4 rounded-2xl border-0 px-4 py-4 text-slate-950 hover:no-underline focus-visible:ring-neutral-400 sm:min-h-[80px] sm:px-6 [&_[data-slot=accordion-trigger-icon]]:hidden">
                  <span className="text-base font-bold sm:text-lg">{question}</span>
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-200 text-slate-600">
                    <Plus className="size-4 group-aria-expanded/accordion-trigger:hidden" />
                    <Minus className="hidden size-4 group-aria-expanded/accordion-trigger:block" />
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-4 pb-5 text-base leading-relaxed text-slate-600 sm:px-6 sm:pb-6">
                  <p className="max-w-[65ch]">{answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <section className="final-cta">
        <h2 className="section-title">Ready to get paid for your creativity?</h2>
        <Link href={signupHref} prefetch={false} className="cta-button landing-metal-rim">Create your Page <Arrow /></Link>
        <p>Free to start</p>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <Link href="/" className="footer-brand"><Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} /><span>Poysha</span></Link>
          <div><Link href="/login">Log in</Link><Link href={signupHref} prefetch={false}>Sign up</Link></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Poysha</span><span>Made for Bangladeshi creators</span></div>
      </footer>
    </>
  );
}
