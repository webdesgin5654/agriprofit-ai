"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  CalculatedOfferResult,
  ComparisonEngineOutput,
  SimulationEngineOutput,
} from "@/server/services/selling-engine.service";
import { formatINR } from "@/lib/format";

const emptySubscribe = () => () => {};

interface SellingChartsProps {
  comparison: ComparisonEngineOutput;
  inspectedOffer: CalculatedOfferResult | null;
}

export function SellingCharts({
  comparison,
  inspectedOffer,
}: SellingChartsProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (comparison.allOffers.length === 0) {
    return null;
  }

  const marketChartData = comparison.allOffers.map((offer) => ({
    marketName: offer.marketName,
    netSellingEarnings: offer.netSellingEarnings,
    grossRevenue: offer.grossRevenue,
    totalExpenses: offer.totalExpenses,
    netEarningsPerQuintal: offer.netEarningsPerQuintal,
    isBest: offer.rankTag === "BEST",
    eligible: offer.eligible,
  }));

  const targetOffer =
    inspectedOffer ?? comparison.bestOffer ?? comparison.allOffers[0]!;

  const expenseBreakdownData = [
    { category: "Transport", amount: targetOffer.expenses.transportCost },
    { category: "Commission", amount: targetOffer.expenses.commissionCost },
    { category: "Packaging", amount: targetOffer.expenses.packagingCost },
    { category: "Loading", amount: targetOffer.expenses.loadingCost },
    { category: "Storage", amount: targetOffer.expenses.storageCost },
    { category: "Other", amount: targetOffer.expenses.otherExpenses },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Net Selling Earnings Comparison */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-base font-bold text-charcoal">
            Net Selling Earnings Comparison
          </h3>
          <p className="mt-0.5 text-xs text-muted-text">
            {comparison.earningsLabel} across compared offers (₹)
          </p>
        </div>

        {!mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={marketChartData}
                margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
                <XAxis
                  dataKey="marketName"
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  formatter={(value) => [
                    formatINR(Number(value ?? 0)),
                    "Net Selling Earnings",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="netSellingEarnings"
                  name="Net Selling Earnings (₹)"
                  radius={[6, 6, 0, 0]}
                >
                  {marketChartData.map((entry, idx) => (
                    <Cell
                      key={`${entry.marketName}-${idx}`}
                      fill={
                        !entry.eligible
                          ? "#94a3b8"
                          : entry.netSellingEarnings < 0
                            ? "#b91c1c"
                            : entry.isBest
                              ? "#14532d"
                              : "#15803d"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 2. Gross Revenue vs Total Expenses */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-base font-bold text-charcoal">
            Gross Revenue vs. Total Selling Expenses
          </h3>
          <p className="mt-0.5 text-xs text-muted-text">
            Revenue generated compared against total itemized market deductions (₹)
          </p>
        </div>

        {!mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={marketChartData}
                margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
                <XAxis
                  dataKey="marketName"
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="grossRevenue"
                  name="Gross Revenue (₹)"
                  fill="#15803d"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="totalExpenses"
                  name="Total Expenses (₹)"
                  fill="#d4a72c"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 3. Expense Breakdown */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-base font-bold text-charcoal">
            Expense Breakdown — {targetOffer.marketName}
          </h3>
          <p className="mt-0.5 text-xs text-muted-text">
            Itemized selling deductions totaling{" "}
            {formatINR(targetOffer.totalExpenses)}
          </p>
        </div>

        {!mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={expenseBreakdownData}
                margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value) => [
                    formatINR(Number(value ?? 0)),
                    "Expense",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="amount"
                  name="Expense (₹)"
                  fill="#d4a72c"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 4. Net Earnings Per Quintal */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-base font-bold text-charcoal">
            Net Earnings Per Quintal
          </h3>
          <p className="mt-0.5 text-xs text-muted-text">
            Effective realization per quintal after all selling expenses (₹/qtl)
          </p>
        </div>

        {!mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={marketChartData}
                margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
                <XAxis
                  dataKey="marketName"
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                  width={60}
                />
                <Tooltip
                  formatter={(value) => [
                    formatINR(Number(value ?? 0)),
                    "Net / qtl",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="netEarningsPerQuintal"
                  name="Net / Quintal (₹)"
                  fill="#14532d"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}

interface SimulationChartProps {
  simulation: SimulationEngineOutput;
}

export function SimulationComparisonChart({
  simulation,
}: SimulationChartProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const data = [
    {
      metric: "Gross Revenue",
      Original: simulation.original.grossRevenue,
      Simulated: simulation.simulated.grossRevenue,
    },
    {
      metric: "Total Expenses",
      Original: simulation.original.totalExpenses,
      Simulated: simulation.simulated.totalExpenses,
    },
    {
      metric: "Net Earnings",
      Original: simulation.original.netSellingEarnings,
      Simulated: simulation.simulated.netSellingEarnings,
    },
  ];

  return (
    <section className="rounded-xl border border-border-subtle bg-surface p-5">
      <div className="mb-4">
        <h3 className="text-base font-bold text-charcoal">
          Original vs. Simulated Financial Comparison
        </h3>
        <p className="mt-0.5 text-xs text-muted-text">
          Side-by-side impact for {simulation.original.marketName} (₹)
        </p>
      </div>

      {!mounted ? (
        <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
              <XAxis
                dataKey="metric"
                tick={{ fontSize: 12, fill: "#4b5e52" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "#4b5e52" }}
                tickLine={false}
                width={68}
              />
              <Tooltip
                formatter={(value) => formatINR(Number(value ?? 0))}
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #dce5d8",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                dataKey="Original"
                name="Original Offer (₹)"
                fill="#64748b"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="Simulated"
                name="Simulated Scenario (₹)"
                fill="#14532d"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
