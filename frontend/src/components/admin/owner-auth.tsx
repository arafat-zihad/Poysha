"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { signInOwner, type Owner } from "@/src/lib/admin-api";
import { ApiError } from "@/src/lib/api";

export function OwnerAuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page owner-auth">
      <header className="site-nav">
        <div className="nav-inner auth-header">
          <Link href="/admin" className="brand" aria-label="Poysha owner console">
            <Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} />
            <span>Poysha</span>
          </Link>
        </div>
      </header>
      <div className="auth-card-wrap">
        <div className="auth-card">{children}</div>
      </div>
    </main>
  );
}

export function OwnerPassword({ setup = false, error }: { setup?: boolean; error?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-2">
      <label htmlFor="owner-password">{setup ? "Create a password" : "Password"}</label>
      <div className="password-field">
        <input id="owner-password" name="password" type={visible ? "text" : "password"}
          autoComplete={setup ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} required
          aria-invalid={error ? true : undefined}
          aria-describedby={[setup && "owner-password-hint", error && "owner-password-error"].filter(Boolean).join(" ") || undefined} />
        <button type="button" aria-controls="owner-password" onClick={() => setVisible(!visible)}>
          {visible ? "Hide password" : "Show password"}
        </button>
      </div>
      {setup && <p id="owner-password-hint" className="owner-auth-hint">Use at least 12 characters.</p>}
      {error && <p id="owner-password-error" className="owner-auth-field-error" role="alert">{error}</p>}
    </div>
  );
}

export function OwnerCode({ error }: { error?: string }) {
  return (
    <div className="grid gap-2">
      <label htmlFor="owner-code">Authenticator code</label>
      <input id="owner-code" name="code" inputMode="numeric" autoComplete="one-time-code"
        className="tabular-nums" required aria-invalid={error ? true : undefined}
        aria-describedby={error ? "owner-code-hint owner-code-error" : "owner-code-hint"} />
      <p id="owner-code-hint" className="owner-auth-hint">Enter the current 6-digit code from your authenticator app.</p>
      {error && <p id="owner-code-error" className="owner-auth-field-error" role="alert">{error}</p>}
    </div>
  );
}

export const ownerCodeError = "Enter the 6-digit code from your authenticator app.";

export function OwnerSignIn({ signedIn }: { signedIn: (owner: Owner) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const code = String(values.get("code") ?? "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) {
      setError({ field: "code", message: ownerCodeError });
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const { data } = await signInOwner({
        email: String(values.get("email") ?? "").trim(), password: String(values.get("password") ?? ""), code,
      });
      signedIn(data);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        setError({ message: "Couldn’t sign in. Check your email and password, then try a fresh authenticator code." });
      } else if (failure instanceof ApiError && failure.status === 429) {
        setError({ message: "Too many sign-in attempts. Wait a few minutes and try again." });
      } else {
        setError({
          message: failure instanceof Error ? failure.message : "Sign-in is temporarily unavailable. Try again.",
          field: failure instanceof ApiError ? failure.field : undefined,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <OwnerAuthLayout>
      <h1>Owner sign-in</h1>
      <p>Sign in to the Poysha owner console.</p>
      <form method="post" onSubmit={submit}>
        <div className="grid gap-2">
          <label htmlFor="owner-email">Email</label>
          <input id="owner-email" name="email" type="email" autoComplete="username" maxLength={255}
            required aria-invalid={error?.field === "email" ? true : undefined}
            aria-describedby={error?.field === "email" ? "owner-email-error" : undefined} />
          {error?.field === "email" && <p id="owner-email-error" className="owner-auth-field-error" role="alert">{error.message}</p>}
        </div>
        <OwnerPassword error={error?.field === "password" ? error.message : undefined} />
        <OwnerCode error={error?.field === "code" ? error.message : undefined} />
        {error && !error.field && <p role="alert" className="auth-error">{error.message}</p>}
        <button type="submit" disabled={busy} className="auth-submit landing-metal-rim">{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer py-2 font-semibold">Need help signing in?</summary>
        <p className="mt-1 text-neutral-600">Setting up owner access? Open the setup link you received. If you forgot your password or lost your authenticator, contact the person who manages your Poysha deployment.</p>
      </details>
    </OwnerAuthLayout>
  );
}
