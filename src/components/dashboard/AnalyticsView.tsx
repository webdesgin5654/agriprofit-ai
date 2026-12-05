"use client";

import Link from "next/link";
import { BarChart3, Plus } from "lucide-react";
import type { DashboardOverviewData } from "@/server/services/dashboard.service";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { formatINR, formatQuintals } from "@/lib/format";

interface AnalyticsViewProps {
  overview: DashboardOverviewData;
}

export function AnalyticsView({ overview }: AnalyticsViewProps) {
  const { metrics, analytics } = overview;
  const hasAnyData =
    metrics.totalCropProfiles > 0 || metrics.totalActiveMarketOffers > 0;

  if (!hasAnyData) {
    return (
      <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
          <BarChart3 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-charcoal">
          No analytics data available yet
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
          Analytics charts are computed strictly from your real saved crop
          profiles, user-entered market offers, and saved selling analyses. Add
          your first crop to begin.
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
    );
  }

  return (
    <div className="space-y-6">
      <DashboardCharts
        cropQuantities={analytics.cropQuantities}
        offerComparisons={analytics.offerComparisons}
      />

      {/* Season Breakdown Table */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <h2 className="text-base font-bold text-charcoal">
          Season Summary (Saved Crop Profiles)
        </h2>
        <p className="mt-0.5 text-xs text-muted-text">
          Real totals grouped by production season from your crop inventory.
        </p>

        {analytics.seasonDistribution.length === 0 ? (
          <p className="mt-4 text-sm text-muted-text">No crop seasons recorded.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs font-semibold text-muted-text">
                  <th className="py-2.5 pr-4">Production Season</th>
                  <th className="px-4 py-2.5 text-right">Crop Profiles</th>
                  <th className="py-2.5 pl-4 text-right">Total Listed Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {analytics.seasonDistribution.map((row) => (
                  <tr key={row.season}>
                    <td className="py-3 pr-4 font-semibold text-charcoal">
                      {row.season}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {row.cropsCount}
                    </td>
                    <td className="py-3 pl-4 text-right font-mono font-semibold text-forest tabular-nums">
                      {formatQuintals(row.quantityQuintals)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Offer Expense vs Quoted Gross Breakdown */}
      {analytics.offerComparisons.length > 0 ? (
        <section className="rounded-xl border border-border-subtle bg-surface p-5">
          <h2 className="text-base font-bold text-charcoal">
            Offer Quote &amp; Expense Summary (User-Entered Offers)
          </h2>
          <p className="mt-0.5 text-xs text-muted-text">
            Side-by-side view of quoted rates, recorded expenses, and estimated
            net payout from your entered offers.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs font-semibold text-muted-text">
                  <th className="py-2.5 pr-4">Market &amp; Crop</th>
                  <th className="px-4 py-2.5 text-right">Rate / qtl</th>
                  <th className="px-4 py-2.5 text-right">Total Expenses</th>
                  <th className="py-2.5 pl-4 text-right">Est. Net Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {analytics.offerComparisons.map((item, idx) => (
                  <tr key={`${item.marketName}-${idx}`}>
                    <td className="py-3 pr-4 font-medium text-charcoal">
                      {item.label}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(item.offeredPricePerQuintal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-muted-text tabular-nums">
                      {formatINR(item.totalExpenses)}
                    </td>
                    <td className="py-3 pl-4 text-right font-mono font-bold text-forest tabular-nums">
                      {formatINR(item.estimatedNetValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
