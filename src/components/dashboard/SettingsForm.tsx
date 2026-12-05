"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { UserProfileDto } from "@/server/services/profile.service";
import { BIHAR_DISTRICTS } from "@/server/validation/profile";
import { formatDateShort } from "@/lib/format";

interface SettingsFormProps {
  initialProfile: UserProfileDto;
}

export function SettingsForm({ initialProfile }: SettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialProfile.name);
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [district, setDistrict] = useState(initialProfile.district ?? "");
  const [stateVal, setStateVal] = useState(initialProfile.state);
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi">(
    initialProfile.preferredLanguage === "hi" ? "hi" : "en",
  );

  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setFieldErrors({});

    if (name.trim().length < 2) {
      setFieldErrors({ name: "Full name must be at least 2 characters." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          district: district.trim() || null,
          state: stateVal.trim() || "Bihar",
          preferredLanguage,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string[]>;
      };

      if (!res.ok) {
        if (json.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, msgs] of Object.entries(json.fieldErrors)) {
            if (msgs[0]) mapped[k] = msgs[0];
          }
          setFieldErrors(mapped);
        }
        setBanner({
          type: "error",
          text: json.error ?? "Unable to update account settings.",
        });
        return;
      }

      setBanner({
        type: "success",
        text: "Profile settings saved.",
      });
      router.refresh();
    } catch {
      setBanner({
        type: "error",
        text: "Network error while saving profile settings.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-xl border border-border-subtle bg-surface p-6 lg:col-span-2">
        <h2 className="text-lg font-bold text-charcoal">Profile &amp; Region</h2>
        <p className="mt-1 text-sm text-muted-text">
          Keep your farmer profile and Bihar district context up to date.
        </p>

        {banner ? (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={
              banner.type === "success"
                ? "mt-4 flex items-center gap-2.5 rounded-xl border border-primary/30 bg-muted-surface px-4 py-3 text-sm font-medium text-forest"
                : "mt-4 flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            }
          >
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <span>{banner.text}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-sm font-semibold text-charcoal"
              >
                Full name <span className="text-red-700">*</span>
              </label>
              <input
                id="settings-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
              />
              {fieldErrors.name ? (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.name}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-phone"
                className="block text-sm font-semibold text-charcoal"
              >
                Phone number (optional)
              </label>
              <input
                id="settings-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
              />
              {fieldErrors.phone ? (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.phone}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-district"
                className="block text-sm font-semibold text-charcoal"
              >
                District (optional)
              </label>
              <input
                id="settings-district"
                type="text"
                list="bihar-districts"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g. Nalanda, Patna, Gaya"
                className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
              />
              <datalist id="bihar-districts">
                {BIHAR_DISTRICTS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
              {fieldErrors.district ? (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.district}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="settings-state"
                className="block text-sm font-semibold text-charcoal"
              >
                State <span className="text-red-700">*</span>
              </label>
              <input
                id="settings-state"
                type="text"
                required
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
              />
              {fieldErrors.state ? (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.state}
                </p>
              ) : null}
            </div>
          </div>

          <div className="max-w-xs">
            <label
              htmlFor="settings-language"
              className="block text-sm font-semibold text-charcoal"
            >
              Preferred language
            </label>
            <select
              id="settings-language"
              value={preferredLanguage}
              onChange={(e) =>
                setPreferredLanguage(e.target.value === "hi" ? "hi" : "en")
              }
              className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div className="border-t border-border-subtle pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Settings</span>
              )}
            </button>
          </div>
        </form>
      </section>

      <aside className="rounded-xl border border-border-subtle bg-surface p-6">
        <h2 className="text-base font-bold text-charcoal">Account Details</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-xs font-semibold text-muted-text">
              Registered Email
            </dt>
            <dd className="mt-0.5 truncate font-medium text-charcoal">
              {initialProfile.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-text">
              Member Since
            </dt>
            <dd className="mt-0.5 font-medium text-charcoal tabular-nums">
              {formatDateShort(initialProfile.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted-text">
              Workspace Protection
            </dt>
            <dd className="mt-0.5 text-xs text-muted-text">
              Protected by HTTP-only database sessions and per-user ownership
              verification on every crop, offer, and analysis record.
            </dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}
