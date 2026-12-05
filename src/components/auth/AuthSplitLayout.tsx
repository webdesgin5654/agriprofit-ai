import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthSplitLayout({
  title,
  subtitle,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Branding & Context Panel */}
      <aside className="flex flex-col justify-between bg-forest px-6 py-8 text-white sm:px-10 lg:col-span-5 lg:py-12">
        <div>
          <BrandLogo href="/" inverted showTagline />
        </div>

        <div className="my-8 hidden space-y-6 lg:block">
          <p className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-gold uppercase">
            AgriTech Bihar • Crop Selling Intelligence
          </p>
          <h2 className="text-3xl font-bold leading-tight">
            Compare market offers by what actually stays in your pocket.
          </h2>
          <ul className="space-y-3 text-sm text-white/90">
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                aria-hidden="true"
              />
              <span>
                Track transport, commission, loading, packaging, and storage
                costs alongside buyer rates.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                aria-hidden="true"
              />
              <span>
                Deterministic financial breakdowns with zero guesswork or
                invented market rates.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-gold"
                aria-hidden="true"
              />
              <span>
                Lightweight interface built to load smoothly on everyday
                smartphones.
              </span>
            </li>
          </ul>
        </div>

        <div className="hidden items-start gap-2.5 rounded-xl bg-white/10 p-4 text-xs text-white/85 lg:flex">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-gold"
            aria-hidden="true"
          />
          <p>
            Your account is protected with encrypted password hashing and
            HTTP-only server sessions.
          </p>
        </div>
      </aside>

      {/* Form Panel */}
      <main className="flex flex-col justify-center px-4 py-8 sm:px-8 lg:col-span-7 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-text transition-colors hover:text-forest"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <div className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-charcoal">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-muted-text">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
