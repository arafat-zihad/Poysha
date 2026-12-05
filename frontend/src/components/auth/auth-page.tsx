"use client";

import { AuthHeader } from "./auth-header";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSiteHost } from "@/src/lib/use-site-host";
import { ApiError, checkUsernameAvailability, getCurrentAccount, loginAccount, registerCreator } from "@/src/lib/api";

const fields = ["username", "fullName", "email", "password", "confirmPassword"] as const;
type Field = typeof fields[number];
type FieldErrors = Partial<Record<Field, string>>;
const usernamePattern = /^[a-z0-9_]{1,30}$/;
type UsernameCheck = { username: string; message: string; invalid?: boolean; available?: boolean };

export function AuthPage({
  mode,
  initialUsername = "",
}: {
  mode: "login" | "register";
  initialUsername?: string;
}) {
  const router = useRouter();
  const register = mode === "register";
  const [username, setUsername] = useState(initialUsername);
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheck | null>(null);
  const normalizedUsername = username.trim().toLowerCase();
  const siteHost = useSiteHost();
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const errorFocus = useRef<Field | null>(null);

  useEffect(() => {
    if (!register || !usernamePattern.test(normalizedUsername)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const { data } = await checkUsernameAvailability(
          normalizedUsername,
          AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        );
        if (controller.signal.aborted) return;
        setUsernameCheck(data.available
          ? { username: normalizedUsername, message: "Username available.", available: true }
          : { username: normalizedUsername, message: "This username is already taken.", invalid: true });
      } catch (checkError) {
        if (controller.signal.aborted) return;
        const invalid = checkError instanceof ApiError && checkError.field === "username";
        setUsernameCheck({
          username: normalizedUsername,
          invalid,
          message: invalid ? checkError.message : "We’ll check this username when you create your account.",
        });
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [normalizedUsername, register]);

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
    const submittedUsername = String(data.get("username") ?? "").trim().toLowerCase();
    const fullName = String(data.get("fullName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const confirmation = String(data.get("confirmPassword") ?? "");
    const emailInput = event.currentTarget.elements.namedItem("email") as HTMLInputElement;
    const invalid: FieldErrors = {};

    if (register && !fullName) invalid.fullName = "Enter your full name.";
    if (register && !usernamePattern.test(submittedUsername)) {
      invalid.username = submittedUsername ? "Use up to 30 letters, numbers, or underscores." : "Enter a username.";
    }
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
        const result = await registerCreator({ fullName, email, username: submittedUsername, password });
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

  const availability = usernameCheck?.username === normalizedUsername ? usernameCheck : null;
  const checkingUsername = usernamePattern.test(normalizedUsername) && !availability;
  const usernameMessage = errors.username ?? availability?.message ?? (checkingUsername ? "Checking availability…" : "");
  const usernameInvalid = Boolean(errors.username || availability?.invalid);

  return (
    <main className={register ? "auth-page join-page" : "auth-page"}>
      <AuthHeader register={register} />
      <section className="auth-card-wrap">
        <div className="auth-card landing-metal-rim">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>{register ? "Choose your public link and make a home for your work." : "Log in to manage your Poysha page."}</p>
          <form ref={form} method="post" noValidate onSubmit={submit} aria-busy={isSubmitting}>
            <fieldset disabled={isSubmitting} className="auth-fields">
              {register && (
                <>
                  <div className="auth-field join-username">
                    <label htmlFor="auth-username">Your page username</label>
                    <div className="auth-url">
                      <span aria-hidden="true">{siteHost}/</span>
                      <input {...fieldProps("username")} required autoComplete="username" autoCapitalize="none"
                        spellCheck={false} placeholder="your_name" value={username}
                        aria-invalid={usernameInvalid || undefined}
                        aria-describedby="auth-username-hint auth-username-status"
                        onChange={(event) => {
                          clearFieldError("username");
                          const value = event.target.value;
                          if (value.trim().toLowerCase() !== normalizedUsername) setUsernameCheck(null);
                          setUsername(value);
                        }} />
                    </div>
                    <p className="join-field-hint" id="auth-username-hint">1–30 letters, numbers, or underscores.</p>
                    <p id="auth-username-status" role="status"
                      className={usernameInvalid ? "auth-field-error" : availability?.available ? "join-available" : "join-field-hint"}>
                      {usernameMessage}
                    </p>
                  </div>
                  <div className="auth-field">
                    <label htmlFor="auth-fullName">Full name</label>
                    <input {...fieldProps("fullName")} required maxLength={100} autoComplete="name" placeholder="Your name" />
                    {fieldError("fullName")}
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
                    autoComplete={register ? "new-password" : "current-password"} placeholder={register ? "At least 8 characters" : "••••••••"} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    aria-label={`${showPassword ? "Hide" : "Show"} ${register ? "passwords" : "password"}`}
                    aria-controls={register ? "auth-password auth-confirmPassword" : "auth-password"}>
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
              {isSubmitting ? register ? "Creating account…" : "Please wait…" : register ? "Create account" : "Log in"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
