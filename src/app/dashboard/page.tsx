import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Calculator,
  Clock,
  FileText,
  Home,
  LayoutDashboard,
  Scale,
  Sprout,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { requireCurrentUser } from "@/server/auth/dal";

export const metadata: Metadata = {
  title: "Dashboard — AgriProfit AI",
  description: "Your authenticated AgriProfit AI selling intelligence workspace.",
};

const UPCOMING_MODULES = [
  {
    icon: Sprout,
    label: "Crop Selling Profiles",
    phase: "Phase 3",
    description: "Save crop batches, quintals, and optional production costs.",
  },
  {
    icon: Scale,
    label: "Market Offer Comparison",
    phase: "Phase 4",
    description:
      "Compare buyer quotes side by side ranked by true net earnings.",
  },
  {
    icon: Calculator,
    label: "What-If Expense Scenarios",
    phase: "Phase 4",
    description:
      "Adjust transport, commission, and loading fees before you sell.",
  },
  {
    icon: FileText,
    label: "Saved Reports & AI Guidance",
    phase: "Phase 5",
    description:
      "Review historical comparisons and plain-English Gemini explanations.",
  },
] as const;

async function DashboardWelcomeShell() {
  const user = await requireCurrentUser();

  return (
    <div className="min-h-screen bg-background text-foreground md:grid md:grid-cols-[260px_1fr]">
      {/* Sidebar Placeholder */}
      <aside className="border-b border-border-subtle bg-forest px-5 py-6 text-white md:border-r md:border-b-0">
        <div className="flex items-center justify-between md:block">
          <BrandLogo href="/dashboard" inverted showTagline />
        </div>

        <nav aria-label="Workspace" className="mt-8 space-y-1.5">
          <div
            aria-current="page"
            className="flex items-center gap-2.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-sm font-semibold text-white"
          >
            <LayoutDashboard className="h-4 w-4 text-gold" aria-hidden="true" />
            <span>Overview</span>
          </div>

          <p className="px-3.5 pt-4 pb-1 text-xs font-semibold tracking-wider text-white/60 uppercase">
            Upcoming Workspace
          </p>

          {UPCOMING_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm text-white/75"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-gold">
                  {item.phase}
                </span>
              </div>
            );
          })}
        </nav>

        <div className="mt-8 border-t border-white/15 pt-4 text-xs text-white/75">
          <p className="font-medium text-white">{user.name}</p>
          <p className="truncate">{user.email}</p>
          <p className="mt-1 text-white/60">Region: {user.state}</p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen flex-col">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle bg-surface px-6 py-4">
          <div className="flex items-center gap-2 text-sm text-muted-text">
            <Home className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-charcoal">Welcome</span>
          </div>
          <LogoutButton />
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
          <section className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm sm:p-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-muted-surface px-3.5 py-1.5 text-xs font-semibold text-forest">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Authenticated Workspace Ready</span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
              Welcome, {user.name}
            </h1>

            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-text">
              Your AgriProfit AI account is active and secured. The interactive
              crop selling workspace is currently being prepared and will open
              here in the next development phase—giving you database-backed crop
              profiles, market offer comparisons, and net-earnings analysis.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {UPCOMING_MODULES.map((module) => {
                const Icon = module.icon;
                return (
                  <div
                    key={module.label}
                    className="rounded-xl border border-border-subtle bg-background p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 font-semibold text-charcoal">
                        <Icon
                          className="h-4 w-4 text-primary"
                          aria-hidden="true"
                        />
                        <span>{module.label}</span>
                      </div>
                      <span className="rounded-full bg-muted-surface px-2.5 py-0.5 text-xs font-semibold text-forest">
                        {module.phase}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted-text">
                      {module.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm font-medium text-muted-text">
          Verifying your session...
        </div>
      }
    >
      <DashboardWelcomeShell />
    </Suspense>
  );
}
