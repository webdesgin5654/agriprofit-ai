import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  Package,
  Plus,
  Scale,
  Sprout,
} from "lucide-react";
import { requireCurrentUser } from "@/server/auth/dal";
import { getDashboardOverview } from "@/server/services/dashboard.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { formatDateShort, formatINR, formatQuintals } from "@/lib/format";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Dashboard Overview — AgriProfit AI",
  description:
    "Overview of your saved crop profiles, user-entered market offers, and selling records.",
};

async function DashboardOverviewContent() {
  const user = await requireCurrentUser();
  const overview = await getDashboardOverview(user.id);
  const { metrics, recentCrops, recentOffers, recentAnalyses, analytics } =
    overview;

  const hasChartData =
    analytics.cropQuantities.length > 0 ||
    analytics.offerComparisons.length > 0;

  return (
    <DashboardShell
      user={user}
      breadcrumb="Overview"
      pageTitle={`Welcome, ${user.name}`}
      pageSubtitle="Live summary of your saved crop profiles, user-entered market offers, and selling records."
      actionSlot={
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/crops"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-forest whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Manage Crops</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* KPI Metric Cards */}
        <section
          aria-label="Workspace metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-text">
              <span>Crop Profiles</span>
              <Sprout className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-charcoal tabular-nums">
              {metrics.totalCropProfiles}
            </p>
            <p className="mt-1 text-xs text-muted-text">
              Saved harvest batches
            </p>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-text">
              <span>Active Market Offers</span>
              <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-charcoal tabular-nums">
              {metrics.totalActiveMarketOffers}
            </p>
            <p className="mt-1 text-xs text-muted-text">
              User-entered buyer quotes
            </p>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-text">
              <span>Total Quantity Listed</span>
              <Package className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-forest tabular-nums">
              {formatQuintals(metrics.totalQuantityQuintals)}
            </p>
            <p className="mt-1 text-xs text-muted-text">
              Across all crop profiles
            </p>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-text">
              <span>Saved Selling Analyses</span>
              <FileSpreadsheet
                className="h-4 w-4 text-primary"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-charcoal tabular-nums">
              {metrics.totalSavedSellingAnalyses}
            </p>
            <p className="mt-1 text-xs text-muted-text">
              Persisted comparisons
            </p>
          </div>
        </section>

        {/* Real-Data Charts or Empty Analytics State */}
        {hasChartData ? (
          <DashboardCharts
            cropQuantities={analytics.cropQuantities}
            offerComparisons={analytics.offerComparisons}
          />
        ) : (
          <section className="rounded-xl border border-border-subtle bg-surface p-6 text-center sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
              <BarChart3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-charcoal">
              Your workspace is ready for your first harvest data
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
              No synthetic or demo numbers are shown here. Add your crop
              profiles and buyer quotes to see live inventory totals and offer
              comparisons.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard/crops"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Crop Profile</span>
              </Link>
              <Link
                href="/dashboard/offers"
                className="inline-flex min-h-11 items-center rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Record Market Offer
              </Link>
            </div>
          </section>
        )}

        {/* Recent Crop Activity & Recent Market Offers */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-charcoal">
                Recent Crop Activity
              </h2>
              <Link
                href="/dashboard/crops"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentCrops.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-text">
                No crop profiles recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle text-sm">
                {recentCrops.map((crop) => (
                  <li
                    key={crop.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-charcoal">
                        {crop.cropName}
                        {crop.variety ? ` (${crop.variety})` : ""}
                      </p>
                      <p className="text-xs text-muted-text">
                        {crop.productionSeason} · {crop.offerCount} offers
                      </p>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-forest tabular-nums">
                      {formatQuintals(crop.quantityQuintals)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-charcoal">
                Recent Market Offers
              </h2>
              <Link
                href="/dashboard/offers"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentOffers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-text">
                No market offers recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle text-sm">
                {recentOffers.map((offer) => (
                  <li
                    key={offer.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-charcoal">
                        {offer.marketName}
                      </p>
                      <p className="text-xs text-muted-text">
                        {offer.cropName} · {formatDateShort(offer.offerDate)} ·
                        User-Entered
                      </p>
                    </div>
                    <span className="shrink-0 font-mono font-semibold text-forest tabular-nums">
                      {formatINR(offer.offeredPricePerQuintal)}/qtl
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Recent Selling Records */}
        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-charcoal">
                Recent Selling Records
              </h2>
              <p className="text-xs text-muted-text">
                Actual saved SellingAnalysis outcomes from your account.
              </p>
            </div>
            <Link
              href="/dashboard/records"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>All records</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentAnalyses.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-text">
              No saved selling analyses yet. Saved comparisons from the Phase 4
              Selling Engine will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-xs font-semibold text-muted-text">
                    <th className="py-2.5 pr-4">Crop</th>
                    <th className="px-4 py-2.5">Selected Market</th>
                    <th className="px-4 py-2.5 text-right">Gross Revenue</th>
                    <th className="px-4 py-2.5 text-right">Expenses</th>
                    <th className="px-4 py-2.5 text-right">Net Earnings</th>
                    <th className="py-2.5 pl-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {recentAnalyses.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4 font-semibold text-charcoal">
                        {item.cropName} ({formatQuintals(item.quantityQuintals)})
                      </td>
                      <td className="px-4 py-3 text-charcoal">
                        {item.bestMarketName}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatINR(item.bestGrossRevenue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-muted-text tabular-nums">
                        {formatINR(item.bestTotalExpenses)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-forest tabular-nums">
                        {formatINR(item.bestNetEarnings)}
                      </td>
                      <td className="py-3 pl-4 text-muted-text tabular-nums">
                        {formatDateShort(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardOverviewContent />
    </Suspense>
  );
}
