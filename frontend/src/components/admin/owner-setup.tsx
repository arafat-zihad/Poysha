"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeOwnerSetup, readOwnerSetup, type OwnerSetup } from "@/src/lib/admin-api";
import { ApiError } from "@/src/lib/api";
import { OwnerAuthLayout, OwnerCode, ownerCodeError, OwnerPassword } from "./owner-auth";

type SetupState =
  | { status: "loading" }
  | { status: "failed"; message: string; retry: boolean }
  | { status: "ready"; inviteToken: string; setup: OwnerSetup };

function setupError(error: unknown) {
  if (error instanceof ApiError && error.status === 429) return "Too many attempts. Wait a few minutes and try again.";
  return error instanceof Error ? error.message : "Couldn’t load owner setup. Try again.";
}

export function OwnerSetupPage() {
  const [state, setState] = useState<SetupState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const inviteToken = window.location.hash.slice(1);
    readOwnerSetup(inviteToken, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ status: "ready", inviteToken, setup: data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const retry = !(error instanceof ApiError && error.status === 404);
        setState({ status: "failed", message: setupError(error), retry });
      });
    return () => controller.abort();
  }, [attempt]);

  return (
    <OwnerAuthLayout>
      <h1>Set up owner access</h1>
      {state.status === "loading" && <p role="status">Checking your setup link…</p>}
      {state.status === "failed" && (
        <div className="mt-4 grid gap-4">
          <p role="alert" className="auth-error">{state.message}</p>
          {state.retry && <button type="button" className="auth-submit landing-metal-rim" onClick={() => {
            setState({ status: "loading" });
            setAttempt(attempt + 1);
          }}>Try again</button>}
          <Link href="/admin" className="w-fit text-sm font-semibold underline">Go to owner sign-in</Link>
        </div>
      )}
      {state.status === "ready" && <OwnerSetupForm {...state} />}
    </OwnerAuthLayout>
  );
}

function OwnerSetupForm({ inviteToken, setup }: { inviteToken: string; setup: OwnerSetup }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string; unavailable?: boolean }>();
  const [copyStatus, setCopyStatus] = useState("");

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(setup.setupKey);
      setCopyStatus("Setup key copied.");
    } catch {
      setCopyStatus("Select and copy the setup key above.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    const code = String(values.get("code") ?? "").replace(/\s/g, "");
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setError({ field: "password", message: "Use at least 12 characters and at most 72 UTF-8 bytes." });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError({ field: "code", message: ownerCodeError });
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await completeOwnerSetup({ inviteToken, password, code });
      window.history.replaceState(window.history.state, "", window.location.pathname);
      router.replace("/admin");
    } catch (failure) {
      setError({
        message: setupError(failure),
        field: failure instanceof ApiError ? failure.field : undefined,
        unavailable: failure instanceof ApiError && [404, 409].includes(failure.status),
      });
      setBusy(false);
    }
  }

  if (error?.unavailable) {
    return (
      <div className="mt-4 grid gap-4">
        <p role="alert" className="auth-error">{error.message}</p>
        <Link href="/admin" className="w-fit text-sm font-semibold underline">Go to owner sign-in</Link>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="mt-5">
      <label>
        Invited email
        <input name="email" type="email" value={setup.email} readOnly autoComplete="username" />
      </label>
      <OwnerPassword setup error={error?.field === "password" ? error.message : undefined} />
      <div className="grid min-w-0 gap-2">
        <h2 className="text-sm font-bold">Set up an authenticator</h2>
        <p className="owner-auth-hint">Scan the QR code with your authenticator app or enter the setup key manually as a time-based account.</p>
        <Image src={setup.qrCode} width={224} height={224} unoptimized
          className="mx-auto h-auto max-w-full" alt="Scan with your authenticator app to add Poysha" />
        <code className="select-all break-all rounded-md bg-neutral-100 p-2 text-center text-sm">{setup.setupKey}</code>
        <button type="button" onClick={copyKey} className="min-h-11 w-fit text-sm font-semibold underline">Copy setup key</button>
        <p className="owner-auth-hint" role="status">{copyStatus}</p>
      </div>
      <OwnerCode error={error?.field === "code" ? error.message : undefined} />
      {error && !error.field && <p role="alert" className="auth-error">{error.message}</p>}
      <button type="submit" disabled={busy} className="auth-submit landing-metal-rim">{busy ? "Setting up…" : "Verify and sign in"}</button>
    </form>
  );
}
