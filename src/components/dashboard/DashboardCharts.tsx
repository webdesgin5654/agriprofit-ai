"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  CropQuantityChartPoint,
  MarketOfferChartPoint,
} from "@/server/services/dashboard.service";
import { formatINR, formatQuintals } from "@/lib/format";

interface DashboardChartsProps {
  cropQuantities: CropQuantityChartPoint[];
  offerComparisons: MarketOfferChartPoint[];
}

const emptySubscribe = () => () => {};

export function DashboardCharts({
  cropQuantities,
  offerComparisons,
}: DashboardChartsProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (cropQuantities.length === 0 && offerComparisons.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Crop Quantities Chart */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-charcoal">
            Listed Quantity by Crop
          </h2>
          <p className="mt-0.5 text-xs text-muted-text">
            Actual harvest quantities saved in your crop profiles (quintals)
          </p>
        </div>

        {cropQuantities.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-text">
            Add crop profiles to view quantity distribution.
          </div>
        ) : !mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={cropQuantities}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#dce5d8" />
                <XAxis
                  dataKey="cropName"
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#4b5e52" }}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => [
                    formatQuintals(Number(value ?? 0)),
                    "Quantity",
                  ]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="quantityQuintals"
                  name="Quantity (qtl)"
                  fill="#15803d"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Market Offer Rates Chart */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-charcoal">
            Quoted Market Rates (User-Entered)
          </h2>
          <p className="mt-0.5 text-xs text-muted-text">
            Offered price per quintal across your recorded market quotes (₹)
          </p>
        </div>

        {offerComparisons.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-text">
            Record market offers to compare quoted rates across buyers.
          </div>
        ) : !mounted ? (
          <div className="h-64 animate-pulse rounded-lg bg-muted-surface" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={offerComparisons}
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
                  width={56}
                />
                <Tooltip
                  formatter={(value) => [formatINR(Number(value ?? 0)), "Price/qtl"]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #dce5d8",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="offeredPricePerQuintal"
                  name="Price / Quintal (₹)"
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
