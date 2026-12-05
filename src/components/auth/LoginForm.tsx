"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { loginSchema } from "@/server/validation/auth";

type LoginFieldName = "email" | "password";
type LoginFieldErrors = Partial<Record<LoginFieldName, string>>;

function isEmbeddedContext(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [touched, setTouched] = useState<Partial<Record<LoginFieldName, boolean>>>(
    {},
  );
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function validateField(
    field: LoginFieldName,
    overrides?: Partial<{ email: string; password: string }>,
  ): string | undefined {
    const parsed = loginSchema.safeParse({
      email: overrides?.email ?? email,
      password: overrides?.password ?? password,
      rememberMe,
    });
    if (parsed.success) return undefined;
    const match = parsed.error.issues.find(
      (issue) => String(issue.path[0]) === field,
    );
    return match?.message;
  }

  function handleBlur(field: LoginFieldName) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  }

  function handleFieldChange(field: LoginFieldName, value: string) {
    if (field === "email") setEmail(value);
    if (field === "password") setPassword(value);
    setFormError(null);

    if (touched[field] || fieldErrors[field]) {
      const err = validateField(field, { [field]: value });
      setFieldErrors((prev) => ({ ...prev, [field]: err }));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current) return;
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password, rememberMe });
    if (!parsed.success) {
      const nextErrors: LoginFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]) as LoginFieldName;
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setTouched({ email: true, password: true });
      setFieldErrors(nextErrors);
      if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (isEmbeddedContext()) {
        headers["X-AgriProfit-Embedded"] = "1";
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers,
        body: JSON.stringify(parsed.data),
      });

      let data: {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      } | null = null;
      const rawText = await response.text();
      if (rawText) {
        try {
          data = JSON.parse(rawText) as {
            error?: string;
            fieldErrors?: Record<string, string[]>;
          };
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        if (data?.fieldErrors) {
          const serverFieldErrors: LoginFieldErrors = {};
          for (const [key, messages] of Object.entries(data.fieldErrors)) {
            if (messages[0]) {
              serverFieldErrors[key as LoginFieldName] = messages[0];
            }
          }
          setFieldErrors(serverFieldErrors);
          if (serverFieldErrors.email) emailRef.current?.focus();
          else if (serverFieldErrors.password) passwordRef.current?.focus();
        }

        const fallbackByStatus =
          response.status === 503
            ? "Database service is temporarily unavailable. Please try again in a moment."
            : response.status >= 500
              ? "Server error while signing in. Please try again shortly."
              : "Invalid email or password. Please try again.";

        setFormError(data?.error ?? fallbackByStatus);
        return;
      }

      // Full document navigation clears any prefetched unauthenticated redirect in Router Cache.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dashboard");
    } catch {
      setFormError(
        "Network error while signing in. Please check your connection and try again.",
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form
      action="/api/auth/login"
      method="POST"
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-sm font-semibold text-charcoal"
        >
          Email address <span className="text-red-700">*</span>
        </label>
        <input
          ref={emailRef}
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          autoCapitalize="none"
          enterKeyHint="next"
          required
          value={email}
          onBlur={() => handleBlur("email")}
          onChange={(e) => handleFieldChange("email", e.target.value)}
          aria-invalid={fieldErrors.email ? "true" : "false"}
          aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
          className="block min-h-12 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted-text/60"
          placeholder="you@example.com"
        />
        {fieldErrors.email ? (
          <p
            id="login-email-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.email}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-semibold text-charcoal"
        >
          Password <span className="text-red-700">*</span>
        </label>
        <div className="relative">
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            value={password}
            onBlur={() => handleBlur("password")}
            onChange={(e) => handleFieldChange("password", e.target.value)}
            aria-invalid={fieldErrors.password ? "true" : "false"}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
            }
            className="block min-h-12 w-full rounded-xl border border-border-subtle bg-surface py-2.5 pr-12 pl-3.5 text-base text-charcoal"
          />
          <button
            type="button"
            aria-pressed={showPassword}
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute top-1/2 right-1.5 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-charcoal"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.password ? (
          <p
            id="login-password-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.password}</span>
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        <input
          id="rememberMe"
          name="rememberMe"
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          className="h-5 w-5 rounded border-border-subtle accent-primary"
        />
        <label htmlFor="rememberMe" className="text-sm text-muted-text">
          Keep me signed in on this device (30 days)
        </label>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-forest disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in...</span>
          </>
        ) : (
          <span>Sign In</span>
        )}
      </button>

      <p className="text-center text-sm text-muted-text">
        New to AgriProfit AI?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary hover:underline"
        >
          Create a free account
        </Link>
      </p>
    </form>
  );
}
