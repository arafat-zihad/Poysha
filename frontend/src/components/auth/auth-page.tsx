"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { normalizeUsername } from "@/src/lib/validations";
import { useSiteHost } from "@/src/lib/use-site-host";
import { ApiError, getCurrentAccount, loginAccount, registerCreator } from "@/src/lib/api";

const fields = ["fullName", "username", "email", "password", "confirmPassword"] as const;
type Field = typeof fields[number];
type FieldErrors = Partial<Record<Field, string>>;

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
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const errorFocus = useRef<Field | null>(null);

  useEffect(() => {
    if (isSubmitting || !errorFocus.current) return;
    const input = form.current?.elements.namedItem(errorFocus.current);
    errorFocus.current = null;
    if (input instanceof HTMLInputElement) input.focus();
  }, [errors, isSubmitting]);

  function showErrors(nextErrors: FieldErrors) {
    errorFocus.current = fields.find((field) => nextErrors[field]) ?? null;
    setErrors(nextErrors);
  }

  function clearFieldError(field: Field) {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
    if (error) setError("");
  }

  function fieldProps(field: Field) {
    return {
      id: `auth-${field}`,
      name: field,
      "aria-invalid": errors[field] ? true : undefined,
      "aria-describedby": errors[field] ? `auth-${field}-error` : undefined,
      onChange: () => clearFieldError(field),
    };
  }

  function fieldError(field: Field) {
    return errors[field] && <p className="auth-field-error" id={`auth-${field}-error`}>{errors[field]}</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const confirmation = String(data.get("confirmPassword") ?? "");
    const emailInput = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const invalid: FieldErrors = {};

    if (register && !fullName) invalid.fullName = "Enter your full name.";
    if (register && !username) invalid.username = "Enter a username.";
    if (!email || emailInput.validity.typeMismatch || (register && !/@[^@]+\.[^@]+$/.test(email))) {
      invalid.email = "Enter a valid email address.";
    }
    if (!password) {
      invalid.password = "Enter your password.";
    } else if (register && (password.length < 8 || new TextEncoder().encode(password).byteLength > 72)) {
      invalid.password = "Use at least 8 characters and at most 72 bytes.";
    }
    if (register && !confirmation) invalid.confirmPassword = "Confirm your password.";
    if (register && confirmation && password !== confirmation) invalid.confirmPassword = "Passwords do not match.";

    setError("");
    showErrors(invalid);
    if (Object.keys(invalid).length) return;

    submitting.current = true;
    setIsSubmitting(true);
    try {
      if (register) {
        const result = await registerCreator({ fullName, email, username, password });
        router.push(`/dashboard/${result.data.profile.username}`);
      } else {
        await loginAccount({ email, password });
        const result = await getCurrentAccount();
        if (!result.data.username) throw new Error("This account does not have a creator profile.");
        router.push(`/dashboard/${result.data.username}`);
      }
    } catch (submitError) {
      const field = submitError instanceof ApiError && register
        ? fields.find((candidate) => candidate === submitError.field)
        : undefined;
      const message = submitError instanceof Error ? submitError.message : "Something went wrong. Please try again.";
      if (field) showErrors({ [field]: message });
      else setError(message);
    } finally {
      submitting.current = false;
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
          <h1>{register ? "Create your page" : "Welcome back"}</h1>
          <p>{register ? "Start receiving support from your audience." : "Log in to manage your Poysha page."}</p>
          <form ref={form} noValidate onSubmit={submit} aria-busy={isSubmitting}>
            <fieldset disabled={isSubmitting} className="auth-fields">
              {register && (
                <>
                  <div className="auth-field">
                    <label htmlFor="auth-fullName">Full name</label>
                    <input {...fieldProps("fullName")} required maxLength={100} autoComplete="name" placeholder="Your name" />
                    {fieldError("fullName")}
                  </div>
                  <div className="auth-field">
                    <label htmlFor="auth-username">Username</label>
                    <div className="auth-url">
                      <span aria-hidden="true">{siteHost}/</span>
                      <input {...fieldProps("username")} required maxLength={30} pattern="[a-z0-9_]+" value={username}
                        onChange={(event) => {
                          clearFieldError("username");
                          setUsername(normalizeUsername(event.target.value));
                        }} />
                    </div>
                    {fieldError("username")}
                  </div>
                </>
              )}
              <div className="auth-field">
                <label htmlFor="auth-email">Email</label>
                <input {...fieldProps("email")} type="email" required maxLength={255} autoComplete={register ? "email" : "username"} placeholder="you@example.com" />
                {fieldError("email")}
              </div>
              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="password-field">
                  <input {...fieldProps("password")} type={showPassword ? "text" : "password"} required minLength={register ? 8 : undefined}
                    autoComplete={register ? "new-password" : "current-password"} placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {fieldError("password")}
              </div>
              {register && (
                <div className="auth-field">
                  <label htmlFor="auth-confirmPassword">Confirm password</label>
                  <div className="password-field">
                    <input {...fieldProps("confirmPassword")} type={showPassword ? "text" : "password"} required minLength={8}
                      autoComplete="new-password" placeholder="••••••••" />
                  </div>
                  {fieldError("confirmPassword")}
                </div>
              )}
            </fieldset>
            {error && <p role="alert" className="auth-error">{error}</p>}
            <button className="auth-submit landing-metal-rim" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Please wait…" : register ? "Create account" : "Log in"}
            </button>
          </form>
          <div className="auth-switch">{register ? "Already have an account?" : "New to Poysha?"} <Link href={register ? "/login" : "/register"}>{register ? "Log in" : "Sign up"}</Link></div>
        </div>
      </section>
    </main>
  );
}
