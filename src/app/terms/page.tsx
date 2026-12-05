import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-charcoal">Terms of Use</h1>
        <p className="mt-4 text-base text-muted-text">
          AgriProfit AI provides decision-support calculations based on the
          quantities, market rates, and selling expenses you enter.
        </p>
        <section className="mt-8 space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-sm text-muted-text">
          <h2 className="text-lg font-semibold text-charcoal">
            Decision Support Only
          </h2>
          <p>
            Results and explanations are informational only and do not
            constitute guaranteed profits, binding buyer commitments, or
            official mandi price quotations.
          </p>
          <p>
            Always verify weighing, quality deductions, payment timelines, and
            written receipts directly with the buyer or market authority before
            completing a sale.
          </p>
        </section>
        <div className="mt-8">
          <Link
            href="/"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Back to Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
