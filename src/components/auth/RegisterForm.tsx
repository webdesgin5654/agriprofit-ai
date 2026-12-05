"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  PASSWORD_POLICY_RULES,
  registerSchema,
} from "@/server/validation/auth";

type FieldName =
  | "name"
  | "email"
  | "password"
  | "confirmPassword"
  | "acceptTerms";

type FieldErrors = Partial<Record<FieldName, string>>;

function isEmbeddedContext(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>(
    {},
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLockRef = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const acceptTermsRef = useRef<HTMLInputElement>(null);

  function validateSingleField(
    field: FieldName,
    overrides?: Partial<{
      name: string;
      email: string;
      password: string;
      confirmPassword: string;
      acceptTerms: boolean;
    }>,
  ): string | undefined {
    const candidate = {
      name: overrides?.name ?? name,
      email: overrides?.email ?? email,
      password: overrides?.password ?? password,
      confirmPassword: overrides?.confirmPassword ?? confirmPassword,
      acceptTerms: overrides?.acceptTerms ?? acceptTerms,
    };

    const parsed = registerSchema.safeParse(candidate);
    if (parsed.success) return undefined;

    const match = parsed.error.issues.find(
      (issue) => String(issue.path[0]) === field,
    );
    return match?.message;
  }

  function handleBlur(field: FieldName) {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateSingleField(field);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  }

  function handleFieldChange(
    field: FieldName,
    nextValue: string | boolean,
  ) {
    if (field === "name" && typeof nextValue === "string") setName(nextValue);
    if (field === "email" && typeof nextValue === "string") setEmail(nextValue);
    if (field === "password" && typeof nextValue === "string") {
      setPassword(nextValue);
    }
    if (field === "confirmPassword" && typeof nextValue === "string") {
      setConfirmPassword(nextValue);
    }
    if (field === "acceptTerms" && typeof nextValue === "boolean") {
      setAcceptTerms(nextValue);
    }

    setFormError(null);

    if (touched[field] || fieldErrors[field]) {
      const override = { [field]: nextValue };
      const err = validateSingleField(field, override);
      setFieldErrors((prev) => ({ ...prev, [field]: err }));
    }

    if (
      field === "password" &&
      (touched.confirmPassword || fieldErrors.confirmPassword) &&
      typeof nextValue === "string"
    ) {
      const confirmErr = validateSingleField("confirmPassword", {
        password: nextValue,
      });
      setFieldErrors((prev) => ({ ...prev, confirmPassword: confirmErr }));
    }
  }

  function focusFirstInvalid(errors: FieldErrors) {
    if (errors.name) nameRef.current?.focus();
    else if (errors.email) emailRef.current?.focus();
    else if (errors.password) passwordRef.current?.focus();
    else if (errors.confirmPassword) confirmPasswordRef.current?.focus();
    else if (errors.acceptTerms) acceptTermsRef.current?.focus();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current) return;
    setFormError(null);

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
      acceptTerms,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]) as FieldName;
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setTouched({
        name: true,
        email: true,
        password: true,
        confirmPassword: true,
        acceptTerms: true,
      });
      setFieldErrors(nextErrors);
      focusFirstInvalid(nextErrors);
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

      const response = await fetch("/api/auth/register", {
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
          const serverFieldErrors: FieldErrors = {};
          for (const [key, messages] of Object.entries(data.fieldErrors)) {
            if (messages[0]) {
              serverFieldErrors[key as FieldName] = messages[0];
            }
          }
          setFieldErrors(serverFieldErrors);
          focusFirstInvalid(serverFieldErrors);
        }

        const fallbackByStatus =
          response.status === 503
            ? "Database service is temporarily unavailable. Please try again in a moment."
            : response.status >= 500
              ? "Server error while creating your account. Please try again shortly."
              : "Unable to create your account. Please try again.";

        setFormError(data?.error ?? fallbackByStatus);
        return;
      }

      // Full document navigation clears any prefetched unauthenticated redirect in Router Cache.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dashboard");
    } catch {
      setFormError(
        "Network error while creating your account. Please check your connection and try again.",
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form
      action="/api/auth/register"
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
          htmlFor="name"
          className="block text-sm font-semibold text-charcoal"
        >
          Full name <span className="text-red-700">*</span>
        </label>
        <input
          ref={nameRef}
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          required
          value={name}
          onBlur={() => handleBlur("name")}
          onChange={(e) => handleFieldChange("name", e.target.value)}
          aria-invalid={fieldErrors.name ? "true" : "false"}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
          className="block min-h-12 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted-text/60"
          placeholder="e.g. Rajesh Kumar"
        />
        {fieldErrors.name ? (
          <p
            id="name-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.name}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-sm font-semibold text-charcoal"
        >
          Email address <span className="text-red-700">*</span>
        </label>
        <p id="email-hint" className="text-xs text-muted-text">
          Format: you@example.com
        </p>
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
          aria-describedby={
            fieldErrors.email ? "email-hint email-error" : "email-hint"
          }
          className="block min-h-12 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted-text/60"
          placeholder="you@example.com"
        />
        {fieldErrors.email ? (
          <p
            id="email-error"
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
        <ul
          id="password-rules"
          className="list-disc space-y-0.5 pl-4 text-xs text-muted-text"
        >
          {PASSWORD_POLICY_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <div className="relative">
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            enterKeyHint="next"
            required
            value={password}
            onBlur={() => handleBlur("password")}
            onChange={(e) => handleFieldChange("password", e.target.value)}
            aria-invalid={fieldErrors.password ? "true" : "false"}
            aria-describedby={
              fieldErrors.password
                ? "password-rules password-error"
                : "password-rules"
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
            id="password-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.password}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="confirmPassword"
          className="block text-sm font-semibold text-charcoal"
        >
          Confirm password <span className="text-red-700">*</span>
        </label>
        <div className="relative">
          <input
            ref={confirmPasswordRef}
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            enterKeyHint="done"
            required
            value={confirmPassword}
            onBlur={() => handleBlur("confirmPassword")}
            onChange={(e) =>
              handleFieldChange("confirmPassword", e.target.value)
            }
            aria-invalid={fieldErrors.confirmPassword ? "true" : "false"}
            aria-describedby={
              fieldErrors.confirmPassword
                ? "confirm-password-error"
                : undefined
            }
            className="block min-h-12 w-full rounded-xl border border-border-subtle bg-surface py-2.5 pr-12 pl-3.5 text-base text-charcoal"
          />
          <button
            type="button"
            aria-pressed={showConfirmPassword}
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            className="absolute top-1/2 right-1.5 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-charcoal"
          >
            {showConfirmPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.confirmPassword ? (
          <p
            id="confirm-password-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.confirmPassword}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-start gap-3">
          <input
            ref={acceptTermsRef}
            id="acceptTerms"
            name="acceptTerms"
            type="checkbox"
            required
            checked={acceptTerms}
            onBlur={() => handleBlur("acceptTerms")}
            onChange={(e) => handleFieldChange("acceptTerms", e.target.checked)}
            aria-invalid={fieldErrors.acceptTerms ? "true" : "false"}
            aria-describedby={
              fieldErrors.acceptTerms ? "accept-terms-error" : undefined
            }
            className="mt-1 h-5 w-5 shrink-0 rounded border-border-subtle accent-primary"
          />
          <label htmlFor="acceptTerms" className="text-sm text-muted-text">
            I agree to the{" "}
            <Link
              href="/terms"
              className="font-semibold text-primary hover:underline"
            >
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="font-semibold text-primary hover:underline"
            >
              Privacy Notice
            </Link>
            .
          </label>
        </div>
        {fieldErrors.acceptTerms ? (
          <p
            id="accept-terms-error"
            className="flex items-center gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.acceptTerms}</span>
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-forest disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <span>Create Free Account</span>
        )}
      </button>

      <p className="text-center text-sm text-muted-text">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
