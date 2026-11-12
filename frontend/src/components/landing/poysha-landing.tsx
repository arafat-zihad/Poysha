"use client";

import Link from "next/link";
import { useState } from "react";
import { normalizeUsername } from "@/src/lib/validations";

const Arrow = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 fill-none stroke-current stroke-[2]">
    <path d="M4 10h11M11 5l5 5-5 5" />
  </svg>
);

export function PoyshaLanding() {
  const [username, setUsername] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
            <img className="brand-mark" src="/poysha-logo.png" alt="" />
            <span>Poysha</span>
          </Link>
          <div className="nav-actions">
            <Link href="/login" className="nav-login">Log in</Link>
            <Link href="/register" className="nav-signup">Sign up</Link>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-kicker"><span className="online-dot" />Loved by Bangladeshi Creators</div>
        <h1><span className="hero-prefix">Start earning <span className="hero-from">from</span></span><br /><span className="rotating-word">creativity</span></h1>
        <p className="hero-copy">The simplest way for Bangladeshi creators to accept support. Receive one-time payments and withdraw to your local wallet.</p>
        <form className="username-form" onSubmit={(e) => { e.preventDefault(); }}>
          <label className="username-box">
            <span>poysha.com/</span>
            <input value={username} onChange={(e) => setUsername(normalizeUsername(e.target.value))} maxLength={30} placeholder="username" aria-label="Username" />
          </label>
          <Link href={`/register${username ? `?username=${encodeURIComponent(username)}` : ""}`} className="hero-button">Start my Page <Arrow /></Link>
        </form>
      </section>

      <section className="how-section">
        <div className="section-eyebrow">How it works</div>
        <h2>From zero to earning<br />in 3 simple steps.</h2>
        <div className="steps-grid">
          {[
            ["01", "✍️", "Create your Page", <>Claim your unique username (e.g., poysha.com/<strong>{username || "rahim"}</strong>) and set up your profile.</>],
            ["02", "🔗", "Share your Link", "Add your Poysha link to Facebook, YouTube, Instagram, or anywhere your audience follows you."],
            ["03", "💸", "Get Paid", "Your supporters pay with local payment methods. You withdraw directly to your mobile wallet."],
          ].map(([number, icon, title, copy]) => (
            <article className="step-card" key={String(number)}>
              <span className="step-number">{number}</span>
              <div className="step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="support-section">
        <div className="support-copy">
          <div className="section-eyebrow">Simple &amp; Fun</div>
          <h2>Support from<br />your biggest fans.</h2>
          <p>Give your audience a simple way to send one-time support and leave a message with it.</p>
        </div>
        <div className="support-card-wrap">
          <div className="support-card">
            <div className="creator-row">
              <div className="creator-avatar">AR</div>
              <div><h3>Buy Aarav a coffee</h3><p>@aarav_creates</p></div>
            </div>
            <div className="coffee-choice">
              <span className="coffee">☕</span><span>x</span>
              {[1,3,5].map((n) => <button key={n} className={n === 3 ? "active" : ""} type="button">{n}</button>)}
            </div>
            <div className="message-preview">Great video! Keep it up ❤️</div>
            <button className="support-button" type="button">Support ৳150</button>
            <div className="supporters">
              <span>Recent supporters</span>
              <p><b>Esha</b> bought 5 coffees <em>Thanks Esha! ❤️</em></p>
              <p><b>Tonmoy</b> bought 3 coffees <em>Waiting for your next video.</em></p>
            </div>
          </div>
        </div>
      </section>

      <section className="feature-section">
        <div className="feature-heading">
          <div className="section-eyebrow">Your Page</div>
          <h2>Everything you need.<br /><span>Nothing you don't.</span></h2>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <div className="profile-preview">
              <div className="profile-cover" />
              <div className="profile-avatar">N</div>
              <b>Nabila</b>
              <span>Designer &amp; illustrator</span>
            </div>
            <div className="feature-copy"><span>01</span><h3>Creator Profile</h3><p>A focused page that brings your bio, work, and support button together.</p></div>
          </article>
          <article className="feature-card yellow-card">
            <div className="payment-preview">
              <span>Support received</span><strong>৳2,500</strong>
              <div className="payment-methods"><b>bKash</b><b>Nagad</b><b>Rocket</b></div>
            </div>
            <div className="feature-copy"><span>02</span><h3>Local Payments</h3><p>Accept support with the payment methods people in Bangladesh already use.</p></div>
          </article>
        </div>
      </section>

      <section className="trust-section">
        <div className="trust-heading"><div className="section-eyebrow">For creators</div><h2>Built for your everyday creative work.</h2></div>
        <div className="benefit-list">
          <article><span>1</span><h3>Easy to share</h3><p>Use one memorable link everywhere.</p></article>
          <article><span>2</span><h3>Quick setup</h3><p>Set up your page in minutes.</p></article>
          <article><span>3</span><h3>Direct support</h3><p>Receive one-time support from your audience.</p></article>
        </div>
      </section>

      <section className="faq-section">
        <div className="faq-heading"><div className="section-eyebrow">FAQ</div><h2>Questions?</h2></div>
        <div className="faq-list">
          {faqs.map(([q,a], i) => (
            <div className={`faq-item ${openFaq === i ? "open" : ""}`} key={q}>
              <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                <span>{q}</span><b>{openFaq === i ? "−" : "+"}</b>
              </button>
              {openFaq === i && <p>{a}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <h2>Ready to get paid<br />for your creativity?</h2>
        <Link href="/register" className="cta-button">Create your Page <Arrow /></Link>
        <p>Free to start</p>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <Link href="/" className="footer-brand"><img className="brand-mark" src="/poysha-logo.png" alt="" /><span>Poysha</span></Link>
          <div><Link href="/login">Log in</Link><Link href="/register">Sign up</Link></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Poysha</span><span>Made for Bangladeshi creators</span></div>
      </footer>
    </>
  );
}
