import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Compass,
  ReceiptIndianRupee,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Truck,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

const PROBLEM_POINTS = [
  {
    icon: TrendingUp,
    title: "Higher market price does not always mean higher earnings",
    description:
      "A mandi quoting ₹50 to ₹100 more per quintal can still pay less in hand once distant haulage and mandi deductions are subtracted.",
  },
  {
    icon: Truck,
    title: "Transportation and commission reduce the final amount",
    description:
      "Transport, arthiya commission, gunny packaging, loading labor, and temporary storage steadily chip away at headline revenue.",
  },
  {
    icon: Scale,
    title: "Farmers need clear financial comparisons",
    description:
      "Comparing two or three buyers side by side on net take-home cash makes the true winning offer immediately obvious.",
  },
  {
    icon: Compass,
    title: "Incomplete information makes selling decisions difficult",
    description:
      "Without a single structured view of costs and payout terms, growers are forced to rely on rough mental estimates under time pressure.",
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: "Step 1",
    title: "Enter crop and quantity",
    description:
      "Record your crop name, harvest batch quantity in quintals, and optional production costs.",
  },
  {
    step: "Step 2",
    title: "Add available market offers",
    description:
      "Enter prices offered by local traders, mandis, FPO centers, or direct buyers.",
  },
  {
    step: "Step 3",
    title: "Include selling expenses",
    description:
      "Add transportation, commission, packaging, loading, storage, and any other selling fees.",
  },
  {
    step: "Step 4",
    title: "Compare net earnings",
    description:
      "Review deterministic gross revenue, total selling expenses, and final net earnings ranked side by side.",
  },
  {
    step: "Step 5",
    title: "Understand the recommended option",
    description:
      "See why the top offer wins, which costs matter most, and what practical next steps to verify.",
  },
] as const;

const CORE_FEATURES = [
  {
    icon: Calculator,
    title: "Smart Selling Calculator",
    description:
      "Exact deterministic calculation of Gross Revenue minus all itemized selling expenses—never guessed or estimated by AI.",
    availability: "Core engine • Works online and offline",
  },
  {
    icon: Scale,
    title: "Market Offer Comparison",
    description:
      "Rank multiple buyers by true net selling earnings instead of misleading per-quintal headline rates.",
    availability: "Core comparison • Side-by-side ranking",
  },
  {
    icon: ReceiptIndianRupee,
    title: "Net Earnings Analysis",
    description:
      "See the exact rupee difference between your best offer and alternative markets before loading your harvest.",
    availability: "Deterministic breakdown • Exact rupee spread",
  },
  {
    icon: ClipboardList,
    title: "Expense Breakdown",
    description:
      "Track transport, commission, packaging, loading, storage, and miscellaneous fees in one clear summary.",
    availability: "Itemized tracking • Highlights top cost drivers",
  },
  {
    icon: SlidersHorizontal,
    title: "What-if Scenarios",
    description:
      "Test how lower transport costs, shared vehicle loads, or a negotiated commission rate change your final payout.",
    availability: "Interactive modeling • Instant recalculation",
  },
  {
    icon: Sparkles,
    title: "AI Selling Guidance",
    description:
      "Plain-English explanations powered by Gemini when connected online, summarizing cost drivers, risks, and next steps.",
    availability: "Optional online AI • Deterministic math always available",
  },
] as const;

const BENEFITS = [
  {
    title: "Better-informed selling decisions",
    description:
      "Evaluate buyer offers with full visibility into every rupee deducted between the farm gate and final settlement.",
  },
  {
    title: "Transparent expense calculations",
    description:
      "Every total follows clear arithmetic you can verify line by line before committing to transport.",
  },
  {
    title: "Easy-to-understand comparisons",
    description:
      "Built for clarity on everyday smartphones with straightforward labels and zero financial jargon.",
  },
  {
    title: "Reduced manual calculations",
    description:
      "Avoid hasty paper-and-pen mistakes when comparing multiple buyers, distances, and commission structures.",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-border-subtle bg-surface">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-muted-surface px-3.5 py-1.5 text-xs font-semibold tracking-wide text-forest uppercase">
                <span>AgriTech Bihar • Fair Pricing Support</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-charcoal sm:text-5xl sm:leading-[1.12]">
                Make Smarter Selling Decisions. Keep More of What You Earn.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-text sm:text-lg">
                Compare agricultural market offers, understand selling expenses,
                and discover which option can leave you with better net
                earnings.
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-forest"
                >
                  <span>Start Free</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="#how-it-works"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border-subtle bg-surface px-6 py-3 text-base font-semibold text-charcoal transition-colors hover:bg-muted-surface"
                >
                  Explore How It Works
                </Link>
              </div>
            </div>

            {/* Lightweight Illustrative Preview Card */}
            <div className="lg:col-span-6">
              <div
                aria-label="Illustrative market offer comparison preview"
                className="rounded-2xl border border-border-subtle bg-background p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                      Illustrative Example
                    </p>
                    <h2 className="text-base font-bold text-charcoal sm:text-lg">
                      Paddy Batch • 40 Quintals
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-white">
                    <BarChart3 className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                    Ranked by Net Earnings
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {/* Offer B - Recommended */}
                  <div className="rounded-xl border-2 border-primary bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-charcoal">
                        Nearby Collection Center
                      </span>
                      <span className="rounded-full bg-muted-surface px-2.5 py-0.5 text-xs font-semibold text-forest">
                        Best Net
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-text">
                      Offered price: ₹2,230 / quintal
                    </p>
                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between text-muted-text">
                        <dt>Gross Revenue</dt>
                        <dd className="font-medium text-charcoal">₹89,200</dd>
                      </div>
                      <div className="flex justify-between text-muted-text">
                        <dt>Selling Expenses</dt>
                        <dd className="font-medium text-charcoal">− ₹2,900</dd>
                      </div>
                      <div className="flex justify-between border-t border-border-subtle pt-1.5 text-sm font-bold text-forest">
                        <dt>Net Earnings</dt>
                        <dd>₹86,300</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Offer A - Higher headline price, lower net */}
                  <div className="rounded-xl border border-border-subtle bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-charcoal">
                        Distant Mandi Buyer
                      </span>
                      <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-muted-text">
                        Higher Quote
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-text">
                      Offered price: ₹2,280 / quintal
                    </p>
                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between text-muted-text">
                        <dt>Gross Revenue</dt>
                        <dd className="font-medium text-charcoal">₹91,200</dd>
                      </div>
                      <div className="flex justify-between text-muted-text">
                        <dt>Selling Expenses</dt>
                        <dd className="font-medium text-charcoal">− ₹8,400</dd>
                      </div>
                      <div className="flex justify-between border-t border-border-subtle pt-1.5 text-sm font-bold text-charcoal">
                        <dt>Net Earnings</dt>
                        <dd>₹82,800</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-gold/40 bg-surface px-4 py-3 text-xs text-charcoal">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>+₹3,500 higher net earnings</strong> with the nearby
                    option despite a ₹50/quintal lower offered price, because
                    transport and mandi expenses are ₹5,500 lower.{" "}
                    <span className="text-muted-text">
                      (Sample figures for illustration only.)
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Section */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-primary uppercase">
              Why Fair Pricing Matters
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
              The highest offered rate is not always the best deal
            </h2>
            <p className="text-base text-muted-text">
              During harvest selling, small differences in distance, mandi
              commissions, and handling charges quickly change how much money
              actually reaches the farmer.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {PROBLEM_POINTS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-border-subtle bg-surface p-6"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-muted-surface text-forest">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-charcoal">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-text">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          className="border-y border-border-subtle bg-surface py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-semibold text-primary uppercase">
                How It Works
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
                Five clear steps from harvest batch to selling decision
              </h2>
            </div>

            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex flex-col rounded-2xl border border-border-subtle bg-background p-5"
                >
                  <span className="inline-flex w-fit rounded-full bg-forest px-2.5 py-1 text-xs font-semibold text-white">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-charcoal">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-text">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Core Features Section */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-primary uppercase">
              Core Features
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
              Built specifically for crop selling clarity
            </h2>
            <p className="text-base text-muted-text">
              Every tool focuses on helping you compare real offers, account for
              every selling cost, and understand the reasoning behind the numbers.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-6"
                >
                  <div>
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-muted-surface text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-charcoal">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-text">
                      {feature.description}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-border-subtle pt-3 text-xs font-medium text-forest">
                    {feature.availability}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Benefits Section */}
        <section className="border-t border-border-subtle bg-muted-surface/60 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-semibold text-primary uppercase">
                Practical Benefits
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
                Designed for everyday farmers and FPO decisions
              </h2>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {BENEFITS.map((benefit) => (
                <div
                  key={benefit.title}
                  className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface p-5"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-charcoal">
                      {benefit.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-text">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust and Transparency Section */}
        <section
          id="about"
          className="border-y border-border-subtle bg-surface py-16"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="rounded-2xl border border-border-subtle bg-background p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-charcoal sm:text-2xl">
                    Built on Honest Numbers and Clear Transparency
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-text sm:text-base">
                    AgriProfit AI calculates comparisons strictly from the crop
                    quantities, buyer offers, and selling expenses you enter. All
                    financial arithmetic is deterministic so you can trust every
                    subtotal.
                  </p>
                  <p className="text-sm leading-relaxed text-muted-text sm:text-base">
                    We never invent live mandi prices, claim unverified rates as
                    official, guarantee buyers, or guarantee farming profits.
                    Illustrative examples are always labeled clearly and kept
                    separate from your personal selling records.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-forest py-16 text-white">
          <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to make a smarter selling decision?
            </h2>
            <p className="mt-3 max-w-xl text-sm text-white/85 sm:text-base">
              Create your free account to save crop profiles, compare market
              offers clearly, and keep more of your harvest earnings.
            </p>
            <div className="mt-7">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3 text-base font-bold text-charcoal transition-opacity hover:opacity-95"
              >
                <span>Create Your Free Account</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
