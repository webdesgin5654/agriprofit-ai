"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  Database,
  Languages,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { GeminiConfigSummary } from "@/server/ai/config";
import type { AdvisorResponsePayload } from "@/server/ai/advisor.service";
import type { SavedSellingAnalysisDetailDto } from "@/server/services/selling-analysis.service";
import {
  buildRuleBasedSellingGuidance,
  type AdvisorLanguage,
} from "@/lib/finance/rule-based-advisor";
import {
  buildSellingRecommendationPure,
  compareCalculatedOffersPure,
  type SellingEngineOfferInput,
} from "@/lib/finance/selling-calculator";
import { useOfflineWorkspace } from "@/components/offline/useOfflineWorkspace";
import { formatDateShort, formatINR, formatQuintals } from "@/lib/format";

interface AdvisorWorkspaceProps {
  userId?: string;
  initialGeminiStatus: GeminiConfigSummary;
  initialAnalyses: SavedSellingAnalysisDetailDto[];
  initialSelectedAnalysisId?: string;
}

function statusBadgeStyle(status: GeminiConfigSummary["status"]): string {
  switch (status) {
    case "CONFIGURED":
      return "border-primary/40 bg-muted-surface text-forest";
    case "UNAVAILABLE":
    case "ERROR":
      return "border-amber-300 bg-amber-50 text-amber-900";
    default:
      return "border-border-subtle bg-background text-charcoal";
  }
}

export function AdvisorWorkspace({
  userId,
  initialGeminiStatus,
  initialAnalyses,
  initialSelectedAnalysisId,
}: AdvisorWorkspaceProps) {
  const offline = useOfflineWorkspace(userId);

  const analyses = useMemo(() => {
    if (initialAnalyses.length > 0) return initialAnalyses;
    return offline.analyses;
  }, [initialAnalyses, offline.analyses]);

  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>(() => {
    if (
      initialSelectedAnalysisId &&
      initialAnalyses.some((a) => a.id === initialSelectedAnalysisId)
    ) {
      return initialSelectedAnalysisId;
    }
    return initialAnalyses[0]?.id ?? "";
  });

  const [language, setLanguage] = useState<AdvisorLanguage>("en");
  const [question, setQuestion] = useState("");
  const [geminiStatus, setGeminiStatus] =
    useState<GeminiConfigSummary>(initialGeminiStatus);
  const [geminiAdvice, setGeminiAdvice] =
    useState<AdvisorResponsePayload["geminiAdvice"]>(null);
  const [isAskingGemini, setIsAskingGemini] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  // Offline Draft Note state
  const [draftNoteTitle, setDraftNoteTitle] = useState("");
  const [draftNoteBody, setDraftNoteBody] = useState("");
  const [draftFeedback, setDraftFeedback] = useState<string | null>(null);

  // Quick Offline Queue Crop state (useful offline or to test conflict/sync)
  const [showOfflineCropForm, setShowOfflineCropForm] = useState(false);
  const [offlineCropName, setOfflineCropName] = useState("");
  const [offlineCropQty, setOfflineCropQty] = useState("");
  const [offlineCropSeason, setOfflineCropSeason] = useState("Rabi");

  const activeAnalysisId = useMemo(() => {
    if (selectedAnalysisId && analyses.some((a) => a.id === selectedAnalysisId)) {
      return selectedAnalysisId;
    }
    return analyses[0]?.id ?? "";
  }, [analyses, selectedAnalysisId]);

  const selectedAnalysis = useMemo(
    () => analyses.find((a) => a.id === activeAnalysisId) ?? null,
    [activeAnalysisId, analyses],
  );

  // Fallback: if user has cached crops/offers offline without a saved analysis yet,
  // derive an on-the-fly deterministic snapshot for rule-based guidance.
  const fallbackOfflineSnapshot = useMemo(() => {
    if (selectedAnalysis?.snapshot) return null;
    const crop = offline.crops[0];
    if (!crop) return null;
    const cropOffers = offline.offers.filter(
      (offer) => offer.cropProfileId === crop.id,
    );
    if (cropOffers.length === 0) return null;

    const engineOffers: SellingEngineOfferInput[] = cropOffers.map((offer) => ({
      offerId: offer.id,
      marketName: offer.marketName,
      location: offer.location,
      buyerName: offer.buyerName,
      offeredPricePerQuintal: offer.offeredPricePerQuintal,
      availableQuantity: offer.availableQuantity,
      transportCost: offer.transportCost,
      commissionCost: offer.commissionCost,
      packagingCost: offer.packagingCost,
      loadingCost: offer.loadingCost,
      storageCost: offer.storageCost,
      otherExpenses: offer.otherExpenses,
      offerDate: offer.offerDate,
      dataSource: offer.dataSource,
      notes: offer.notes,
    }));

    const comparison = compareCalculatedOffersPure({
      offers: engineOffers,
      selectedQuantity: crop.quantityQuintals,
      productionCostTotal: crop.productionCostTotal,
    });
    const recommendation = buildSellingRecommendationPure({
      cropName: crop.cropName,
      comparison,
    });

    return {
      cropSnapshot: {
        id: crop.id,
        cropName: crop.cropName,
        variety: crop.variety,
        quantityQuintals: crop.quantityQuintals,
        productionSeason: crop.productionSeason,
        productionCostTotal: crop.productionCostTotal,
      },
      selectedQuantity: crop.quantityQuintals,
      comparison,
      recommendation,
    };
  }, [offline.crops, offline.offers, selectedAnalysis]);

  const activeSnapshot = selectedAnalysis?.snapshot ?? fallbackOfflineSnapshot;

  const ruleBasedGuidance = useMemo(() => {
    if (!activeSnapshot) return null;
    return buildRuleBasedSellingGuidance(
      {
        cropSnapshot: activeSnapshot.cropSnapshot,
        selectedQuantity: activeSnapshot.selectedQuantity,
        comparison: activeSnapshot.comparison,
        recommendation: activeSnapshot.recommendation,
      },
      language,
    );
  }, [activeSnapshot, language]);

  async function handleAskGemini(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAnalysis) return;
    if (!offline.isOnline) {
      setGeminiError(
        "Gemini AI requires an active internet connection. Rule-Based Selling Guidance remains available offline below.",
      );
      return;
    }

    setIsAskingGemini(true);
    setGeminiError(null);

    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisId: selectedAnalysis.id,
          language,
          mode: "gemini",
          question: question.trim() || undefined,
        }),
      });
      const json = (await res.json()) as AdvisorResponsePayload & {
        error?: string;
      };
      if (!res.ok) {
        setGeminiError(
          json.error ??
            "Unable to contact Gemini AI right now. Rule-Based Selling Guidance remains available.",
        );
        return;
      }

      setGeminiStatus({
        status: json.geminiStatus,
        configured: json.geminiStatus === "CONFIGURED",
        model: json.model ?? initialGeminiStatus.model,
        message: json.geminiStatusMessage,
      });
      setGeminiAdvice(json.geminiAdvice);
    } catch {
      setGeminiError(
        "Network error while contacting Gemini AI. Deterministic calculations and Rule-Based Guidance remain unaffected.",
      );
    } finally {
      setIsAskingGemini(false);
    }
  }

  async function handleSaveAdvisorDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !draftNoteTitle.trim()) return;
    await offline.saveDraft({
      draftType: "ADVISOR_NOTE",
      title: draftNoteTitle.trim(),
      payload: {
        analysisId: selectedAnalysis?.id ?? null,
        language,
        notes: draftNoteBody.trim(),
      },
    });
    setDraftNoteTitle("");
    setDraftNoteBody("");
    setDraftFeedback("Advisor note draft saved locally in IndexedDB.");
  }

  async function handleQueueOfflineCrop(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !offlineCropName.trim()) return;
    const qty = Number(offlineCropQty);
    if (!Number.isFinite(qty) || qty <= 0) return;

    await offline.queueMutation({
      entityType: "CROP",
      action: "CREATE",
      payload: {
        cropName: offlineCropName.trim(),
        quantityQuintals: qty,
        productionSeason: offlineCropSeason,
      },
    });
    setOfflineCropName("");
    setOfflineCropQty("");
    setShowOfflineCropForm(false);
  }

  const conflictItems = offline.syncQueue.filter(
    (item) => item.status === "CONFLICT",
  );
  const activeQueueItems = offline.syncQueue.filter(
    (item) => item.status !== "SYNCED",
  );

  return (
    <div className="space-y-6">
      {/* 1. AI Configuration + Online/Offline Sync Header */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-charcoal">
                  AI Integration Status
                </h2>
                <p className="mt-0.5 text-xs text-muted-text">
                  Gemini AI enhances explanations when configured on the server.
                  Financial numbers are always computed deterministically.
                </p>
              </div>
            </div>
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${statusBadgeStyle(
                geminiStatus.status,
              )}`}
            >
              {geminiStatus.status}
            </span>
          </div>

          <p className="mt-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 text-xs text-charcoal">
            {geminiStatus.message}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={
                  offline.isOnline
                    ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted-surface text-forest"
                    : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900"
                }
              >
                {offline.isOnline ? (
                  <Wifi className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <h2 className="text-base font-bold text-charcoal">
                  {offline.isOnline
                    ? "Online & Offline Cache Ready"
                    : "Offline Mode Active"}
                </h2>
                <p className="mt-0.5 text-xs text-muted-text">
                  {offline.lastSyncedAt
                    ? `Last synced ${formatDateShort(offline.lastSyncedAt)} · Offline supports cached reads, rule-based guidance, drafts & queued creates/edits; deletes and Gemini AI require internet.`
                    : "Private IndexedDB stores your cached crops, offers, analyses, and drafts. Deletes and Gemini AI require internet."}
                </p>
              </div>
            </div>
            {userId ? (
              <button
                type="button"
                disabled={offline.isSyncing || !offline.isOnline}
                onClick={() => void offline.syncNow()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border-subtle bg-background px-3 py-1.5 text-xs font-semibold text-charcoal hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                {offline.isSyncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                )}
                Sync Now
              </button>
            ) : null}
          </div>

          <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div className="rounded-lg border border-border-subtle bg-background px-2 py-2">
              <dt className="text-[11px] text-muted-text">Crops</dt>
              <dd className="font-mono text-sm font-bold text-charcoal tabular-nums">
                {offline.crops.length}
              </dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background px-2 py-2">
              <dt className="text-[11px] text-muted-text">Offers</dt>
              <dd className="font-mono text-sm font-bold text-charcoal tabular-nums">
                {offline.offers.length}
              </dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background px-2 py-2">
              <dt className="text-[11px] text-muted-text">Analyses</dt>
              <dd className="font-mono text-sm font-bold text-charcoal tabular-nums">
                {analyses.length}
              </dd>
            </div>
            <div className="rounded-lg border border-border-subtle bg-background px-2 py-2">
              <dt className="text-[11px] text-muted-text">Queued</dt>
              <dd className="font-mono text-sm font-bold text-charcoal tabular-nums">
                {activeQueueItems.length}
              </dd>
            </div>
          </dl>

          {offline.syncMessage ? (
            <p className="mt-2.5 text-xs font-medium text-forest">
              {offline.syncMessage}
            </p>
          ) : null}
          {offline.syncError ? (
            <p className="mt-2.5 text-xs font-medium text-red-700">
              {offline.syncError}
            </p>
          ) : null}
        </div>
      </section>

      {/* 2. Conflict Resolution Panel (shown only if 409 SYNC_CONFLICT occurred) */}
      {conflictItems.length > 0 ? (
        <section
          aria-label="Sync conflicts requiring decision"
          className="rounded-xl border border-amber-400 bg-amber-50/90 p-5"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-900"
              aria-hidden="true"
            />
            <div className="flex-1">
              <h2 className="text-base font-bold text-charcoal">
                Synchronization Conflicts Detected ({conflictItems.length})
              </h2>
              <p className="mt-0.5 text-xs text-amber-950">
                The server record was updated after your offline edit. No record
                is silently overwritten—choose which version to keep.
              </p>

              <div className="mt-4 space-y-3">
                {conflictItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-amber-300 bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-charcoal">
                        {item.entityType} Update Conflict
                      </p>
                      <span className="font-mono text-xs text-muted-text">
                        ID: {item.entityId ?? item.clientSyncId}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-red-800">
                      {item.errorMessage}
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-border-subtle bg-background p-3">
                        <p className="text-xs font-semibold text-charcoal">
                          Your Local Changes
                        </p>
                        <pre className="mt-1 overflow-x-auto text-[11px] text-muted-text">
                          {JSON.stringify(item.payload, null, 2)}
                        </pre>
                      </div>
                      <div className="rounded-lg border border-border-subtle bg-background p-3">
                        <p className="text-xs font-semibold text-charcoal">
                          Latest Server Record
                        </p>
                        <pre className="mt-1 overflow-x-auto text-[11px] text-muted-text">
                          {JSON.stringify(item.serverRecord, null, 2)}
                        </pre>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={offline.isSyncing}
                        onClick={() =>
                          void offline.resolveConflictItem(
                            item.id,
                            "KEEP_SERVER",
                          )
                        }
                        className="inline-flex min-h-9 items-center rounded-xl border border-border-subtle bg-background px-3.5 py-1.5 text-xs font-semibold text-charcoal hover:bg-muted-surface"
                      >
                        Keep Server Version
                      </button>
                      <button
                        type="button"
                        disabled={offline.isSyncing}
                        onClick={() =>
                          void offline.resolveConflictItem(
                            item.id,
                            "OVERWRITE_SERVER",
                          )
                        }
                        className="inline-flex min-h-9 items-center rounded-xl bg-forest px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary"
                      >
                        Overwrite Server With Local Draft
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. Analysis Selector & English/Hindi Switcher */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex-1">
            <label
              htmlFor="advisor-analysis-select"
              className="block text-xs font-semibold text-charcoal"
            >
              Select Saved Selling Analysis
            </label>
            {analyses.length > 0 ? (
              <select
                id="advisor-analysis-select"
                value={activeAnalysisId}
                onChange={(e) => {
                  setSelectedAnalysisId(e.target.value);
                  setGeminiAdvice(null);
                  setGeminiError(null);
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
              >
                {analyses.map((analysis) => (
                  <option key={analysis.id} value={analysis.id}>
                    {analysis.title} — {analysis.bestMarketName} (
                    {formatINR(analysis.bestNetEarnings)}) ·{" "}
                    {formatDateShort(analysis.createdAt)}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-1.5 text-sm text-muted-text">
                {activeSnapshot
                  ? "Using cached crop and market offers from IndexedDB for offline guidance."
                  : "No saved selling analyses yet. Run a comparison in Smart Selling first."}
              </p>
            )}
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-charcoal">
              <Languages className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
              Guidance Language
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-background p-1">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={
                  language === "en"
                    ? "min-h-9 rounded-lg bg-forest px-3.5 py-1.5 text-xs font-semibold text-white"
                    : "min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-text hover:text-charcoal"
                }
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={
                  language === "hi"
                    ? "min-h-9 rounded-lg bg-forest px-3.5 py-1.5 text-xs font-semibold text-white"
                    : "min-h-9 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-muted-text hover:text-charcoal"
                }
              >
                हिन्दी (Hindi)
              </button>
            </div>
          </div>
        </div>
      </section>

      {!activeSnapshot || !ruleBasedGuidance ? (
        <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
            <Calculator className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-charcoal">
            Save a Smart Selling comparison to unlock personalized advice
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
            Both Rule-Based Selling Guidance and Gemini AI explanations are
            anchored to your verified deterministic market comparisons.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/dashboard/selling"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
            >
              Open Smart Selling Engine
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* 4. Deterministic Truth Summary */}
          <section className="rounded-xl border border-border-subtle bg-forest p-5 text-white">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gold">
                  Deterministic Source of Truth · Engine v
                  {activeSnapshot.comparison.calculationVersion}
                </p>
                <h2 className="mt-0.5 text-lg font-bold">
                  {activeSnapshot.cropSnapshot.cropName} (
                  {formatQuintals(activeSnapshot.selectedQuantity)}) —{" "}
                  {activeSnapshot.comparison.bestOffer?.marketName ??
                    "No Eligible Market"}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90">
                <ShieldCheck className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                {activeSnapshot.comparison.earningsLabel}
              </span>
            </div>

            {activeSnapshot.comparison.bestOffer ? (
              <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-white/10 px-4 py-3">
                  <dt className="text-xs text-white/75">Gross Revenue</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {formatINR(activeSnapshot.comparison.bestOffer.grossRevenue)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/10 px-4 py-3">
                  <dt className="text-xs text-white/75">Total Expenses</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {formatINR(activeSnapshot.comparison.bestOffer.totalExpenses)}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/15 px-4 py-3">
                  <dt className="text-xs text-gold">Net Selling Earnings</dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-gold tabular-nums">
                    {formatINR(
                      activeSnapshot.comparison.bestOffer.netSellingEarnings,
                    )}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/10 px-4 py-3">
                  <dt className="text-xs text-white/75">
                    Advantage vs Next Best
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                    {formatINR(activeSnapshot.comparison.advantageOverNext)}
                  </dd>
                </div>
              </dl>
            ) : null}
          </section>

          {/* 5. Rule-Based Selling Guidance (Always Available Offline & Keyless) */}
          <section
            aria-label="Rule-Based Selling Guidance"
            className="rounded-xl border border-border-subtle bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-forest">
                  Offline-Ready · Deterministic Rules · No External AI Used
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-charcoal">
                  {ruleBasedGuidance.label}
                </h2>
              </div>
              {ruleBasedGuidance.highestExpenseCategory ? (
                <div className="rounded-xl border border-border-subtle bg-background px-3 py-2 text-right">
                  <p className="text-[11px] font-medium text-muted-text">
                    Top Cost Driver
                  </p>
                  <p className="font-mono text-xs font-bold text-charcoal tabular-nums">
                    {ruleBasedGuidance.highestExpenseCategory.label}:{" "}
                    {formatINR(ruleBasedGuidance.highestExpenseCategory.amount)}{" "}
                    (
                    {
                      ruleBasedGuidance.highestExpenseCategory
                        .shareOfTotalExpensesPercent
                    }
                    %)
                  </p>
                </div>
              ) : null}
            </div>

            <p className="mt-4 text-sm font-semibold text-charcoal">
              {ruleBasedGuidance.summary}
            </p>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                  {language === "hi"
                    ? "गणना व्याख्या (Calculation Breakdown)"
                    : "Calculation Explanation"}
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                  {ruleBasedGuidance.explanation.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>

                {ruleBasedGuidance.expenseInsights.length > 0 ? (
                  <>
                    <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-text">
                      {language === "hi"
                        ? "खर्च विश्लेषण (Expense Analysis)"
                        : "Expense Analysis"}
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                      {ruleBasedGuidance.expenseInsights.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>

              <div>
                {ruleBasedGuidance.opportunities.length > 0 ? (
                  <>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      {language === "hi"
                        ? "संभावित अवसर (Opportunities)"
                        : "Potential Opportunities"}
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                      {ruleBasedGuidance.opportunities.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </>
                ) : null}

                {ruleBasedGuidance.risksAndMissingInfo.length > 0 ? (
                  <>
                    <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-text">
                      {language === "hi"
                        ? "जोखिम व अनुपलब्ध जानकारी (Risks & Missing Info)"
                        : "Risks & Missing Information"}
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-amber-950">
                      {ruleBasedGuidance.risksAndMissingInfo.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </>
                ) : null}

                <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-text">
                  {language === "hi"
                    ? "अगले व्यावहारिक कदम (Next Steps)"
                    : "Suggested Next Steps"}
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                  {ruleBasedGuidance.nextSteps.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted-text">
              {ruleBasedGuidance.disclaimer}
            </p>
          </section>

          {/* 6. Gemini AI Advisor Section (Separated Clearly from Rule-Based) */}
          <section
            aria-label="Gemini AI Selling Advisor"
            className="rounded-xl border border-border-subtle bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted-surface text-forest">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-charcoal">
                    Gemini AI Selling Explanation
                  </h2>
                  <p className="text-xs text-muted-text">
                    Optional natural-language synthesis grounded strictly in
                    your saved deterministic figures. Never modifies numbers or
                    rankings.
                  </p>
                </div>
              </div>
              <span
                className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${statusBadgeStyle(
                  geminiStatus.status,
                )}`}
              >
                {geminiStatus.status}
              </span>
            </div>

            {geminiStatus.status !== "CONFIGURED" || !offline.isOnline ? (
              <div className="mt-4 rounded-xl border border-border-subtle bg-background p-4 text-sm text-muted-text">
                <p className="font-semibold text-charcoal">
                  {!offline.isOnline
                    ? "Gemini AI is unavailable while offline."
                    : "Gemini AI is currently inactive on the server."}
                </p>
                <p className="mt-1 text-xs">
                  {!offline.isOnline
                    ? "Reconnect to the internet to request a server-side Gemini explanation. Your deterministic calculations and Rule-Based Selling Guidance above remain 100% functional."
                    : geminiStatus.message}
                </p>
              </div>
            ) : (
              <form onSubmit={handleAskGemini} className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="gemini-question-input"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Optional Question about This Analysis (Max 500 characters)
                  </label>
                  <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="gemini-question-input"
                      type="text"
                      maxLength={500}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder={
                        language === "hi"
                          ? "उदाहरण: परिवहन खर्च घटाने पर क्या असर होगा?"
                          : "e.g., Why did the higher rate market not rank #1?"
                      }
                      className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
                    />
                    <button
                      type="submit"
                      disabled={isAskingGemini || !selectedAnalysis}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isAskingGemini ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 text-gold" aria-hidden="true" />
                          Ask Gemini AI
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {geminiError ? (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{geminiError}</span>
              </div>
            ) : null}

            {geminiAdvice ? (
              <div className="mt-4 space-y-4 rounded-xl border border-primary/35 bg-muted-surface/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-forest">
                    Generated by Gemini AI ({geminiAdvice.modelUsed})
                  </p>
                  <span className="text-xs text-muted-text">
                    Language: {geminiAdvice.language === "hi" ? "Hindi" : "English"}
                  </span>
                </div>
                <p className="text-sm font-semibold text-charcoal">
                  {geminiAdvice.summary}
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Explanation
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-charcoal">
                      {geminiAdvice.explanation.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Potential Opportunities
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-charcoal">
                      {geminiAdvice.potentialOpportunities.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Risks &amp; Uncertainties
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-amber-950">
                      {geminiAdvice.risksAndUncertainties.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Suggested Next Steps
                    </h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-charcoal">
                      {geminiAdvice.suggestedNextSteps.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {geminiAdvice.distinctionNotes ? (
                  <div className="space-y-1 border-t border-border-subtle pt-2.5 text-xs text-muted-text">
                    <p>
                      <strong className="text-charcoal">Verified inputs:</strong>{" "}
                      {geminiAdvice.distinctionNotes.verifiedDataNote}
                    </p>
                    <p>
                      <strong className="text-charcoal">Missing info:</strong>{" "}
                      {geminiAdvice.distinctionNotes.missingInfoNote}
                    </p>
                  </div>
                ) : null}
                <p className="border-t border-border-subtle pt-2.5 text-xs text-muted-text">
                  {geminiAdvice.disclaimer}
                </p>
              </div>
            ) : null}
          </section>
        </>
      )}

      {/* 7. Offline Drafts & Synchronization Queue Workspace */}
      {userId ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-forest" aria-hidden="true" />
                <h2 className="text-base font-bold text-charcoal">
                  Local Offline Drafts ({offline.drafts.length})
                </h2>
              </div>
            </div>
            <p className="mt-1 text-xs text-muted-text">
              Notes and calculations saved in your device&apos;s private
              IndexedDB storage. Automatically cleared when you sign out.
            </p>

            <form onSubmit={handleSaveAdvisorDraft} className="mt-4 space-y-2.5">
              <input
                type="text"
                maxLength={120}
                required
                value={draftNoteTitle}
                onChange={(e) => setDraftNoteTitle(e.target.value)}
                placeholder="Draft title (e.g., Patna trader phone quote)"
                className="min-h-10 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-xs text-charcoal"
              />
              <textarea
                rows={2}
                maxLength={500}
                value={draftNoteBody}
                onChange={(e) => setDraftNoteBody(e.target.value)}
                placeholder="Optional offline notes (buyer contact, transport terms...)"
                className="w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-xs text-charcoal"
              />
              <button
                type="submit"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Draft Locally
              </button>
            </form>

            {draftFeedback ? (
              <p className="mt-2 text-xs font-medium text-forest">
                {draftFeedback}
              </p>
            ) : null}

            <div className="mt-4 space-y-2">
              {offline.drafts.length === 0 ? (
                <p className="text-xs text-muted-text">
                  No local drafts stored right now.
                </p>
              ) : (
                offline.drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-background p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-charcoal">
                        {draft.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-text">
                        {draft.draftType} · {formatDateShort(draft.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void offline.removeDraft(draft.id)}
                      aria-label={`Delete draft ${draft.title}`}
                      className="rounded-lg p-1.5 text-muted-text hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-charcoal">
                Offline Sync Queue ({offline.syncQueue.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowOfflineCropForm((v) => !v)}
                className="text-xs font-semibold text-forest hover:underline"
              >
                {showOfflineCropForm ? "Close" : "+ Queue Offline Crop"}
              </button>
            </div>
            <p className="mt-1 text-xs text-muted-text">
              Records created or queued offline sync idempotently via{" "}
              <code className="font-mono">clientSyncId</code> when connected.
            </p>

            {showOfflineCropForm ? (
              <form
                onSubmit={handleQueueOfflineCrop}
                className="mt-3 grid gap-2 rounded-xl border border-border-subtle bg-background p-3 sm:grid-cols-3"
              >
                <input
                  type="text"
                  required
                  value={offlineCropName}
                  onChange={(e) => setOfflineCropName(e.target.value)}
                  placeholder="Crop (e.g., Wheat)"
                  className="min-h-9 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={offlineCropQty}
                  onChange={(e) => setOfflineCropQty(e.target.value)}
                  placeholder="Qty (qtl)"
                  className="min-h-9 rounded-lg border border-border-subtle bg-surface px-2.5 font-mono text-xs tabular-nums"
                />
                <div className="flex gap-1.5">
                  <select
                    value={offlineCropSeason}
                    onChange={(e) => setOfflineCropSeason(e.target.value)}
                    className="min-h-9 flex-1 rounded-lg border border-border-subtle bg-surface px-2 text-xs"
                  >
                    <option value="Rabi">Rabi</option>
                    <option value="Kharif">Kharif</option>
                    <option value="Zaid">Zaid</option>
                  </select>
                  <button
                    type="submit"
                    className="min-h-9 rounded-lg bg-forest px-3 text-xs font-semibold text-white"
                  >
                    Queue
                  </button>
                </div>
              </form>
            ) : null}

            <div className="mt-4 space-y-2">
              {offline.syncQueue.length === 0 ? (
                <p className="text-xs text-muted-text">
                  Sync queue is clear. All offline actions have been synchronized.
                </p>
              ) : (
                offline.syncQueue.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-charcoal">
                        {item.entityType} · {item.action}
                      </p>
                      <p className="truncate text-[11px] text-muted-text">
                        Sync ID: {item.clientSyncId}
                        {item.errorMessage ? ` · ${item.errorMessage}` : ""}
                      </p>
                    </div>
                    <span
                      className={
                        item.status === "SYNCED"
                          ? "inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest"
                          : item.status === "CONFLICT" ||
                              item.status === "FAILED"
                            ? "font-mono text-[11px] font-semibold text-red-700"
                            : "font-mono text-[11px] font-semibold text-amber-800"
                      }
                    >
                      {item.status === "SYNCED" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                      {item.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
