"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  PaginatedSellingRecordsResult,
  SellingRecordDto,
} from "@/server/services/analysis.service";
import { downloadSellingReportHtml } from "@/lib/selling-report";
import { formatDateShort, formatINR, formatQuintals } from "@/lib/format";

interface CropOption {
  id: string;
  cropName: string;
  variety: string | null;
}

interface RecordsViewerProps {
  initialData: PaginatedSellingRecordsResult;
  cropOptions: CropOption[];
}

export function RecordsViewer({
  initialData,
  cropOptions,
}: RecordsViewerProps) {
  const [data, setData] = useState<PaginatedSellingRecordsResult>(initialData);
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [viewingRecord, setViewingRecord] = useState<SellingRecordDto | null>(
    null,
  );
  const [deletingRecord, setDeletingRecord] =
    useState<SellingRecordDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!viewingRecord && !deletingRecord) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setViewingRecord(null);
        setDeletingRecord(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewingRecord, deletingRecord]);

  const fetchRecords = useCallback(
    async (params: {
      searchVal: string;
      cropVal: string;
      fromVal: string;
      toVal: string;
      pageVal: number;
    }) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const qs = new URLSearchParams();
        if (params.searchVal.trim()) qs.set("search", params.searchVal.trim());
        if (params.cropVal !== "ALL") qs.set("cropProfileId", params.cropVal);
        if (params.fromVal) qs.set("dateFrom", params.fromVal);
        if (params.toVal) qs.set("dateTo", params.toVal);
        qs.set("page", String(params.pageVal));
        qs.set("pageSize", "10");

        const res = await fetch(`/api/records?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as PaginatedSellingRecordsResult & {
          error?: string;
        };
        if (!res.ok) {
          setLoadError(json.error ?? "Unable to load selling records.");
          return;
        }
        setData(json);
      } catch {
        setLoadError("Network error while loading selling records.");
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    void fetchRecords({
      searchVal: search,
      cropVal: cropFilter,
      fromVal: dateFrom,
      toVal: dateTo,
      pageVal: 1,
    });
  }

  function handleResetFilters() {
    setSearch("");
    setCropFilter("ALL");
    setDateFrom("");
    setDateTo("");
    void fetchRecords({
      searchVal: "",
      cropVal: "ALL",
      fromVal: "",
      toVal: "",
      pageVal: 1,
    });
  }

  function handlePageChange(nextPage: number) {
    void fetchRecords({
      searchVal: search,
      cropVal: cropFilter,
      fromVal: dateFrom,
      toVal: dateTo,
      pageVal: nextPage,
    });
  }

  async function handleConfirmDelete() {
    if (!deletingRecord) return;
    setIsDeleting(true);
    setBanner(null);

    try {
      const res = await fetch(`/api/selling/analyses/${deletingRecord.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error ?? "Unable to delete saved selling analysis.",
        });
        return;
      }

      const deletedTitle = deletingRecord.title;
      setDeletingRecord(null);
      if (viewingRecord?.id === deletingRecord.id) {
        setViewingRecord(null);
      }
      setBanner({
        type: "success",
        text: `Deleted saved analysis "${deletedTitle}".`,
      });
      await fetchRecords({
        searchVal: search,
        cropVal: cropFilter,
        fromVal: dateFrom,
        toVal: dateTo,
        pageVal: data.page,
      });
    } catch {
      setBanner({
        type: "error",
        text: "Network error while deleting selling analysis.",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  const hasActiveFilters =
    search.trim().length > 0 ||
    cropFilter !== "ALL" ||
    dateFrom.length > 0 ||
    dateTo.length > 0;

  return (
    <div className="space-y-6">
      {banner ? (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={
            banner.type === "error"
              ? "flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
              : "flex items-center gap-2.5 rounded-xl border border-primary/35 bg-muted-surface/70 px-4 py-3 text-sm text-forest"
          }
        >
          {banner.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      <section className="rounded-xl border border-border-subtle bg-surface p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-charcoal">
              Saved Selling Analyses ({data.total})
            </h2>
            <p className="text-xs text-muted-text">
              Immutable comparison and What-If snapshots saved in your database.
              Original snapshots remain intact even if market offers are edited
              or deleted later.
            </p>
          </div>
          <Link
            href="/dashboard/selling"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-forest"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            New Comparison
          </Link>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <label htmlFor="records-search" className="sr-only">
              Search selling records
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <input
                id="records-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search crop, market, or analysis title..."
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-background py-2 pr-3 pl-9 text-sm text-charcoal placeholder:text-muted-text/70"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="records-crop-filter" className="sr-only">
              Filter by crop
            </label>
            <select
              id="records-crop-filter"
              value={cropFilter}
              onChange={(e) => {
                const next = e.target.value;
                setCropFilter(next);
                void fetchRecords({
                  searchVal: search,
                  cropVal: next,
                  fromVal: dateFrom,
                  toVal: dateTo,
                  pageVal: 1,
                });
              }}
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            >
              <option value="ALL">All Crops</option>
              {cropOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cropName}
                  {c.variety ? ` (${c.variety})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Analysis from date"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            />
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Analysis to date"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            />
          </div>

          <div className="flex items-center gap-2 lg:col-span-1">
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border-subtle bg-muted-surface px-3 py-2 text-sm font-semibold text-forest hover:bg-border-subtle/50"
            >
              Apply
            </button>
          </div>
        </form>
        {hasActiveFilters ? (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Reset Filters
            </button>
          </div>
        ) : null}
      </section>

      {loadError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>{loadError}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-lg bg-muted-surface"
            />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
            <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-charcoal">
            {hasActiveFilters
              ? "No matching selling records found"
              : "No saved selling analyses yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
            {hasActiveFilters
              ? "Try clearing your filters to check all saved selling records."
              : "Compare market offers or run a What-If scenario in Smart Selling and click Save Analysis to record your selling decisions here."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Clear Filters
              </button>
            ) : (
              <>
                <Link
                  href="/dashboard/selling"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-forest"
                >
                  Open Smart Selling
                </Link>
                <Link
                  href="/dashboard/offers"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                >
                  Manage Market Offers
                </Link>
              </>
            )}
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-muted-surface/60 text-xs font-semibold text-muted-text">
                  <th className="px-4 py-3">Crop &amp; Scenario</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3">Selected Market</th>
                  <th className="px-4 py-3 text-right">Gross Revenue</th>
                  <th className="px-4 py-3 text-right">Total Expenses</th>
                  <th className="px-4 py-3 text-right">Net Earnings</th>
                  <th className="px-4 py-3">Analysis Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.items.map((record) => (
                  <tr
                    key={record.id}
                    className="transition-colors hover:bg-muted-surface/35"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-charcoal">
                        {record.cropName}
                      </p>
                      <p className="text-xs text-muted-text">
                        {record.title} ·{" "}
                        {record.scenarioType === "WHAT_IF"
                          ? "What-If Scenario"
                          : "Market Comparison"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                      {formatQuintals(record.selectedQuantity)}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-charcoal">
                      {record.bestMarketName}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                      {formatINR(record.bestGrossRevenue)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-muted-text tabular-nums">
                      {formatINR(record.bestTotalExpenses)}
                    </td>
                    <td
                      className={
                        record.bestNetEarnings < 0
                          ? "px-4 py-3.5 text-right font-mono font-bold text-red-700 tabular-nums"
                          : "px-4 py-3.5 text-right font-mono font-bold text-forest tabular-nums"
                      }
                    >
                      {formatINR(record.bestNetEarnings)}
                    </td>
                    <td className="px-4 py-3.5 text-muted-text tabular-nums">
                      {formatDateShort(record.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(record)}
                          aria-label={`View snapshot for ${record.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-charcoal hover:bg-muted-surface"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {record.snapshot ? (
                          <button
                            type="button"
                            onClick={() =>
                              downloadSellingReportHtml({
                                title: record.title,
                                snapshot: record.snapshot!,
                              })
                            }
                            aria-label={`Download report for ${record.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-forest hover:bg-muted-surface"
                          >
                            <Download className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setDeletingRecord(record)}
                          aria-label={`Delete ${record.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-border-subtle lg:hidden">
            {data.items.map((record) => (
              <div key={record.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-charcoal">
                      {record.cropName} ({formatQuintals(record.selectedQuantity)})
                    </h3>
                    <p className="text-xs text-muted-text">
                      Market: {record.bestMarketName} ·{" "}
                      {record.scenarioType === "WHAT_IF"
                        ? "What-If"
                        : "Comparison"}{" "}
                      · {formatDateShort(record.createdAt)}
                    </p>
                  </div>
                  <span
                    className={
                      record.bestNetEarnings < 0
                        ? "font-mono text-sm font-bold text-red-700 tabular-nums"
                        : "font-mono text-sm font-bold text-forest tabular-nums"
                    }
                  >
                    {formatINR(record.bestNetEarnings)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-muted-text tabular-nums">
                  <span>Gross: {formatINR(record.bestGrossRevenue)}</span>
                  <span>Expenses: {formatINR(record.bestTotalExpenses)}</span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setViewingRecord(record)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-xs font-semibold text-charcoal hover:bg-muted-surface"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    View Snapshot
                  </button>
                  {record.snapshot ? (
                    <button
                      type="button"
                      onClick={() =>
                        downloadSellingReportHtml({
                          title: record.title,
                          snapshot: record.snapshot!,
                        })
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-xs font-semibold text-forest hover:bg-muted-surface"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Report
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setDeletingRecord(record)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {data.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border-subtle px-4 py-3 text-xs text-muted-text">
              <span className="tabular-nums">
                Page {data.page} of {data.totalPages} · {data.total} total
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => handlePageChange(data.page - 1)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 font-semibold text-charcoal hover:bg-muted-surface disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => handlePageChange(data.page + 1)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 font-semibold text-charcoal hover:bg-muted-surface disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Snapshot Inspection Modal */}
      {viewingRecord ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="snapshot-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                  {viewingRecord.scenarioType === "WHAT_IF"
                    ? "What-If Scenario Snapshot"
                    : "Market Comparison Snapshot"}{" "}
                  · Engine v{viewingRecord.calculationVersion}
                </p>
                <h2
                  id="snapshot-modal-title"
                  className="mt-0.5 text-lg font-bold text-charcoal"
                >
                  {viewingRecord.title}
                </h2>
                <p className="text-xs text-muted-text">
                  Saved on {formatDateShort(viewingRecord.createdAt)} ·{" "}
                  {viewingRecord.cropName} (
                  {formatQuintals(viewingRecord.selectedQuantity)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                aria-label="Close snapshot modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-charcoal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {viewingRecord.snapshot ? (
              <div className="mt-5 space-y-5">
                <div className="rounded-xl border border-border-subtle bg-background p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                    {viewingRecord.snapshot.comparison.earningsLabel}
                  </p>
                  <p className="mt-1 text-base font-bold text-charcoal">
                    {viewingRecord.snapshot.recommendation.headline}
                  </p>
                  <p className="mt-1 text-sm text-muted-text">
                    {viewingRecord.snapshot.recommendation.summary}
                  </p>
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-charcoal">
                    {viewingRecord.snapshot.recommendation.reasons.map(
                      (r, idx) => (
                        <li key={idx}>{r}</li>
                      ),
                    )}
                  </ul>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border-subtle">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-subtle bg-muted-surface/60 font-semibold text-muted-text">
                        <th className="px-3 py-2.5">Market</th>
                        <th className="px-3 py-2.5 text-right">Price/qtl</th>
                        <th className="px-3 py-2.5 text-right">Gross</th>
                        <th className="px-3 py-2.5 text-right">Expenses</th>
                        <th className="px-3 py-2.5 text-right">Net Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {viewingRecord.snapshot.comparison.allOffers.map((o) => (
                        <tr key={o.offerId}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-charcoal">
                              {o.marketName}
                            </p>
                            <p className="text-[11px] text-muted-text">
                              {o.eligible
                                ? `Rank #${o.rank ?? "-"}`
                                : o.ineligibilityReason}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatINR(o.offeredPricePerQuintal)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatINR(o.grossRevenue)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatINR(o.totalExpenses)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-forest tabular-nums">
                            {formatINR(o.netSellingEarnings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {viewingRecord.snapshot.simulation ? (
                  <div className="rounded-xl border border-border-subtle bg-background p-4 text-xs">
                    <p className="font-semibold text-charcoal">
                      What-If Baseline vs. Simulated
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3 tabular-nums">
                      <div>
                        Original Net:{" "}
                        <strong>
                          {formatINR(
                            viewingRecord.snapshot.simulation.original
                              .netSellingEarnings,
                          )}
                        </strong>
                      </div>
                      <div>
                        Simulated Net:{" "}
                        <strong>
                          {formatINR(
                            viewingRecord.snapshot.simulation.simulated
                              .netSellingEarnings,
                          )}
                        </strong>
                      </div>
                      <div>
                        Net Difference:{" "}
                        <strong>
                          {formatINR(
                            viewingRecord.snapshot.simulation.deltas
                              .netSellingEarningsDelta,
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                ) : null}

                <p className="text-xs text-muted-text">
                  {viewingRecord.snapshot.recommendation.disclaimer}
                </p>
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border-subtle bg-background p-4">
                  <p className="text-xs text-muted-text">Best Market</p>
                  <p className="mt-1 font-bold text-charcoal">
                    {viewingRecord.bestMarketName}
                  </p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-background p-4">
                  <p className="text-xs text-muted-text">Gross Revenue</p>
                  <p className="mt-1 font-mono font-bold text-charcoal tabular-nums">
                    {formatINR(viewingRecord.bestGrossRevenue)}
                  </p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-background p-4">
                  <p className="text-xs text-muted-text">Net Selling Earnings</p>
                  <p className="mt-1 font-mono font-bold text-forest tabular-nums">
                    {formatINR(viewingRecord.bestNetEarnings)}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-border-subtle pt-4">
              {viewingRecord.snapshot ? (
                <button
                  type="button"
                  onClick={() =>
                    downloadSellingReportHtml({
                      title: viewingRecord.title,
                      snapshot: viewingRecord.snapshot!,
                    })
                  }
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-forest"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Report
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold text-charcoal hover:bg-muted-surface"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deletingRecord ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-record-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <h2
              id="delete-record-title"
              className="text-lg font-bold text-charcoal"
            >
              Delete Saved Analysis?
            </h2>
            <p className="mt-2 text-sm text-muted-text">
              Are you sure you want to permanently delete{" "}
              <strong className="text-charcoal">{deletingRecord.title}</strong>?
              This removes the saved snapshot from your selling records without
              affecting your crop profiles or market offers.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingRecord(null)}
                className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Deleting...
                  </>
                ) : (
                  "Delete Analysis"
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
