"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizeUsername } from "@/src/lib/validations";
import { useSiteHost } from "@/src/lib/use-site-host";
import {
  getCurrentAccount,
  loginAccount,
  registerCreator,
  requestRegistrationEmail,
} from "@/src/lib/api";

export function AuthPage({
  mode,
  initialUsername = "",
}: {
  mode: "login" | "register";
  initialUsername?: string;
}) {
  const router = useRouter();
  const register = mode === "register";
  const [username, setUsername] = useState(normalizeUsername(initialUsername));
  const siteHost = useSiteHost();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (register && data.get("password") !== data.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }
    setError("");

    const submittedEmail = email.trim();
    const password = String(data.get("password") ?? "");

    if (register && new TextEncoder().encode(password).byteLength > 72) {
      setError("Password must be at most 72 UTF-8 bytes.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (register) {
        if (!codeSent) {
          await requestRegistrationEmail(submittedEmail);
          setCodeSent(true);
          return;
        }
        const result = await registerCreator({
          fullName: String(data.get("fullName") ?? "").trim(),
          email: submittedEmail,
          username,
          password,
          verificationCode: String(data.get("verificationCode") ?? ""),
        });
        router.push(`/dashboard/${result.data.profile.username}`);
      } else {
        await loginAccount({ email: submittedEmail, password });
        const result = await getCurrentAccount();
        if (!result.data.username) {
          throw new Error("This account does not have a creator profile.");
        }
        router.push(`/dashboard/${result.data.username}`);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-header">
        <Link href="/" className="brand"><Image className="brand-mark" src="/poysha-logo.png" alt="" width={34} height={34} /><span>Poysha</span></Link>
      </div>
      <section className="auth-card-wrap">
        <div className="auth-card landing-metal-rim">
          <h1>{register ? "Create your Page" : "Welcome back"}</h1>
          <p>{register ? "Start receiving support from your audience." : "Log in to manage your Poysha Page."}</p>
          <form onSubmit={submit}>
            {register && <label>Full name<input name="fullName" required placeholder="Your name" /></label>}
            {register && (
              <>
                <label>Username<div className="auth-url"><span>{siteHost}/</span><input name="username" required maxLength={30} pattern="[a-zA-Z0-9_]+" value={username} onChange={(e) => setUsername(normalizeUsername(e.target.value))} aria-label="Username" /></div></label>
              </>
            )}
            <label>Email<input name="email" type="email" required placeholder="you@example.com" value={email} disabled={isSubmitting} onChange={(event) => { setEmail(event.target.value); setCodeSent(false); }} /></label>
            <label>Password<div className="password-field"><input name="password" type={showPassword ? "text" : "password"} required minLength={8} placeholder="••••••••" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div></label>
            {register && <label>Confirm password<div className="password-field"><input name="confirmPassword" type={showPassword ? "text" : "password"} required minLength={8} placeholder="••••••••" /></div></label>}
            {register && codeSent && (
              <>
                <p role="status">Check your email for the registration code.</p>
                <label>Registration code<input name="verificationCode" required maxLength={1024} autoComplete="one-time-code" /></label>
                <button type="button" disabled={isSubmitting} onClick={() => setCodeSent(false)}>Request another code</button>
              </>
            )}
            {error && <div className="auth-error">{error}</div>}
            <button className="auth-submit landing-metal-rim" type="submit" disabled={isSubmitting}>{isSubmitting ? "Please wait..." : register ? (codeSent ? "Create account" : "Send registration code") : "Log in"}</button>
          </form>
          <div className="auth-switch">{register ? "Already have an account?" : "New to Poysha?"} <Link href={register ? "/login" : "/register"}>{register ? "Log in" : "Sign up"}</Link></div>
        </div>
      </section>
    </main>
  );
}
