"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Save,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  WifiOff,
} from "lucide-react";
import type { MarketOfferDto } from "@/server/services/offer.service";
import type {
  CompareOffersResponse,
  SavedSellingAnalysisDetailDto,
  SellingComparisonSnapshot,
  SimulateOfferResponse,
} from "@/server/services/selling-analysis.service";
import type { CalculatedOfferResult } from "@/server/services/selling-engine.service";
import {
  buildSellingRecommendationPure,
  compareCalculatedOffersPure,
  simulateOfferScenarioPure,
  type SellingEngineOfferInput,
} from "@/lib/finance/selling-calculator";
import { useOfflineWorkspace } from "@/components/offline/useOfflineWorkspace";
import {
  SellingCharts,
  SimulationComparisonChart,
} from "@/components/dashboard/SellingCharts";
import { downloadSellingReportHtml } from "@/lib/selling-report";
import { formatDateShort, formatINR, formatQuintals } from "@/lib/format";

export interface SellingCropOption {
  id: string;
  cropName: string;
  variety: string | null;
  quantityQuintals: number;
  productionSeason: string;
  productionCostTotal?: number | null;
}

interface SmartSellingWorkspaceProps {
  userId?: string;
  crops: SellingCropOption[];
  offers: MarketOfferDto[];
  savedAnalysesCount: number;
}

interface SimulationFormState {
  offeredPricePerQuintal: string;
  transportCost: string;
  commissionCost: string;
  packagingCost: string;
  loadingCost: string;
  storageCost: string;
  otherExpenses: string;
}

function createSyncId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sync-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function offerToSimulationForm(offer: MarketOfferDto): SimulationFormState {
  return {
    offeredPricePerQuintal: String(offer.offeredPricePerQuintal),
    transportCost: String(offer.transportCost),
    commissionCost: String(offer.commissionCost),
    packagingCost: String(offer.packagingCost),
    loadingCost: String(offer.loadingCost),
    storageCost: String(offer.storageCost),
    otherExpenses: String(offer.otherExpenses),
  };
}

function formatSignedINR(value: number): string {
  if (value > 0) return `+${formatINR(value)}`;
  return formatINR(value);
}

function rankLabel(offer: CalculatedOfferResult): string {
  if (!offer.eligible) return "Insufficient Stock";
  if (offer.rankTag === "BEST") return "#1 Best Option";
  if (offer.rankTag === "SECOND_BEST") return "#2 Second-Best";
  if (offer.rankTag === "LOWEST") return `#${offer.rank ?? "-"} Lowest`;
  return `#${offer.rank ?? "-"} Option`;
}

function toEngineOfferInput(offer: MarketOfferDto): SellingEngineOfferInput {
  return {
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
  };
}

export function SmartSellingWorkspace({
  userId,
  crops: propCrops,
  offers: propOffers,
  savedAnalysesCount,
}: SmartSellingWorkspaceProps) {
  const offline = useOfflineWorkspace(userId);
  const crops = useMemo(
    () => (propCrops.length > 0 ? propCrops : offline.crops),
    [offline.crops, propCrops],
  );
  const offers = useMemo(
    () => (propOffers.length > 0 ? propOffers : offline.offers),
    [offline.offers, propOffers],
  );

  const initialCrop = crops[0] ?? null;
  const initialCropOffers = useMemo(
    () =>
      initialCrop
        ? offers.filter((offer) => offer.cropProfileId === initialCrop.id)
        : [],
    [initialCrop, offers],
  );

  const [selectedCropId, setSelectedCropId] = useState<string>(
    initialCrop?.id ?? "",
  );
  const [selectedQuantityStr, setSelectedQuantityStr] = useState<string>(
    initialCrop ? String(initialCrop.quantityQuintals) : "",
  );
  const [selectedOfferIds, setSelectedOfferIds] = useState<string[]>(
    initialCropOffers.map((o) => o.id),
  );
  const [activeMode, setActiveMode] = useState<"compare" | "what_if">(
    "compare",
  );

  // Comparison state
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [comparisonResult, setComparisonResult] =
    useState<CompareOffersResponse | null>(null);
  const [inspectedOfferId, setInspectedOfferId] = useState<string | null>(null);
  const [compareSyncId, setCompareSyncId] = useState<string>(createSyncId);
  const [analysisTitle, setAnalysisTitle] = useState("");
  const [isSavingCompare, setIsSavingCompare] = useState(false);
  const [saveCompareSuccess, setSaveCompareSuccess] =
    useState<SavedSellingAnalysisDetailDto | null>(null);
  const [saveCompareError, setSaveCompareError] = useState<string | null>(null);

  // What-If Simulator state
  const [simBaseOfferId, setSimBaseOfferId] = useState<string>(
    initialCropOffers[0]?.id ?? "",
  );
  const [simForm, setSimForm] = useState<SimulationFormState>(
    initialCropOffers[0]
      ? offerToSimulationForm(initialCropOffers[0])
      : {
          offeredPricePerQuintal: "",
          transportCost: "0",
          commissionCost: "0",
          packagingCost: "0",
          loadingCost: "0",
          storageCost: "0",
          otherExpenses: "0",
        },
  );
  const [isSimulating, setIsSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<SimulateOfferResponse | null>(
    null,
  );
  const [simSyncId, setSimSyncId] = useState<string>(createSyncId);
  const [simTitle, setSimTitle] = useState("");
  const [isSavingSim, setIsSavingSim] = useState(false);
  const [saveSimSuccess, setSaveSimSuccess] =
    useState<SavedSellingAnalysisDetailDto | null>(null);
  const [saveSimError, setSaveSimError] = useState<string | null>(null);

  const [totalSavedCount, setTotalSavedCount] = useState(savedAnalysesCount);
  const [offlineStatusMessage, setOfflineStatusMessage] = useState<string | null>(
    null,
  );

  const selectedCrop = useMemo(
    () => crops.find((c) => c.id === selectedCropId) ?? null,
    [crops, selectedCropId],
  );

  const cropOffers = useMemo(
    () => offers.filter((offer) => offer.cropProfileId === selectedCropId),
    [offers, selectedCropId],
  );

  const simBaseOffer = useMemo(
    () => cropOffers.find((o) => o.id === simBaseOfferId) ?? null,
    [cropOffers, simBaseOfferId],
  );

  const parsedQuantity = Number(selectedQuantityStr);
  const quantityError = useMemo(() => {
    if (!selectedCrop) return null;
    if (!selectedQuantityStr.trim()) {
      return "Enter the quantity in quintals you plan to sell.";
    }
    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      return "Selling quantity must be greater than 0 quintals.";
    }
    if (parsedQuantity > selectedCrop.quantityQuintals) {
      return `Cannot exceed saved crop harvest quantity (${formatQuintals(selectedCrop.quantityQuintals)}).`;
    }
    return null;
  }, [parsedQuantity, selectedCrop, selectedQuantityStr]);

  function handleCropChange(nextCropId: string) {
    setSelectedCropId(nextCropId);
    const nextCrop = crops.find((c) => c.id === nextCropId) ?? null;
    const nextOffers = offers.filter((o) => o.cropProfileId === nextCropId);
    setSelectedQuantityStr(nextCrop ? String(nextCrop.quantityQuintals) : "");
    setSelectedOfferIds(nextOffers.map((o) => o.id));
    setComparisonResult(null);
    setCompareError(null);
    setSaveCompareSuccess(null);
    setSaveCompareError(null);
    setInspectedOfferId(null);

    const firstOffer = nextOffers[0] ?? null;
    setSimBaseOfferId(firstOffer?.id ?? "");
    if (firstOffer) {
      setSimForm(offerToSimulationForm(firstOffer));
    }
    setSimResult(null);
    setSimError(null);
    setSaveSimSuccess(null);
    setSaveSimError(null);
  }

  function handleQuantityChange(val: string) {
    setSelectedQuantityStr(val);
    setComparisonResult(null);
    setSaveCompareSuccess(null);
    setSimResult(null);
    setSaveSimSuccess(null);
  }

  function toggleOfferSelection(offerId: string) {
    setComparisonResult(null);
    setSaveCompareSuccess(null);
    setSelectedOfferIds((prev) =>
      prev.includes(offerId)
        ? prev.filter((id) => id !== offerId)
        : [...prev, offerId],
    );
  }

  function handleSelectAllOffers() {
    setComparisonResult(null);
    setSaveCompareSuccess(null);
    setSelectedOfferIds(cropOffers.map((o) => o.id));
  }

  function handleClearOfferSelection() {
    setComparisonResult(null);
    setSaveCompareSuccess(null);
    setSelectedOfferIds([]);
  }

  function runLocalComparison(): CompareOffersResponse | null {
    if (!selectedCrop) return null;
    const pickedOffers = cropOffers.filter((o) =>
      selectedOfferIds.includes(o.id),
    );
    if (pickedOffers.length === 0) return null;

    const comparison = compareCalculatedOffersPure({
      offers: pickedOffers.map(toEngineOfferInput),
      selectedQuantity: parsedQuantity,
      productionCostTotal: selectedCrop.productionCostTotal ?? null,
    });
    const recommendation = buildSellingRecommendationPure({
      cropName: selectedCrop.cropName,
      comparison,
    });
    return {
      crop: {
        id: selectedCrop.id,
        cropName: selectedCrop.cropName,
        variety: selectedCrop.variety,
        quantityQuintals: selectedCrop.quantityQuintals,
        productionSeason: selectedCrop.productionSeason,
        productionCostTotal: selectedCrop.productionCostTotal ?? null,
      },
      comparison,
      recommendation,
    };
  }

  async function handleRunComparison() {
    if (!selectedCrop || quantityError) return;
    if (selectedOfferIds.length === 0) {
      setCompareError("Select at least one market offer to compare.");
      return;
    }

    setIsComparing(true);
    setCompareError(null);
    setSaveCompareSuccess(null);
    setSaveCompareError(null);
    setOfflineStatusMessage(null);

    if (!offline.isOnline) {
      try {
        const localResult = runLocalComparison();
        if (!localResult) {
          setCompareError("Unable to compute offline comparison.");
          return;
        }
        setComparisonResult(localResult);
        setInspectedOfferId(
          localResult.comparison.bestOffer?.offerId ??
            localResult.comparison.allOffers[0]?.offerId ??
            null,
        );
        setCompareSyncId(createSyncId());
        setOfflineStatusMessage(
          "Computed offline in browser using the shared decimal finance engine.",
        );
      } catch (err) {
        setCompareError(
          err instanceof Error
            ? err.message
            : "Unable to compare selected offers offline.",
        );
      } finally {
        setIsComparing(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/selling/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cropProfileId: selectedCrop.id,
          selectedQuantity: parsedQuantity,
          offerIds: selectedOfferIds,
        }),
      });
      const json = (await res.json()) as CompareOffersResponse & {
        error?: string;
      };
      if (!res.ok) {
        setCompareError(json.error ?? "Unable to compare selected offers.");
        return;
      }

      setComparisonResult(json);
      setInspectedOfferId(
        json.comparison.bestOffer?.offerId ??
          json.comparison.allOffers[0]?.offerId ??
          null,
      );
      setCompareSyncId(createSyncId());
    } catch {
      const localResult = runLocalComparison();
      if (localResult) {
        setComparisonResult(localResult);
        setInspectedOfferId(
          localResult.comparison.bestOffer?.offerId ??
            localResult.comparison.allOffers[0]?.offerId ??
            null,
        );
        setOfflineStatusMessage(
          "Connection lost — computed deterministically offline from cached quotes.",
        );
      } else {
        setCompareError("Network error while running market comparison.");
      }
    } finally {
      setIsComparing(false);
    }
  }

  async function handleSaveComparison() {
    if (!comparisonResult || !selectedCrop) return;
    if (comparisonResult.comparison.eligibleOffers.length === 0) {
      setSaveCompareError(
        "At least one eligible offer is required before saving an analysis.",
      );
      return;
    }

    const payload = {
      cropProfileId: selectedCrop.id,
      selectedQuantity: comparisonResult.comparison.selectedQuantity,
      title: analysisTitle.trim() || undefined,
      scenarioType: "COMPARISON" as const,
      offerIds: comparisonResult.comparison.allOffers.map((o) => o.offerId),
      clientSyncId: compareSyncId,
    };

    if (!offline.isOnline && userId) {
      await offline.queueMutation({
        entityType: "ANALYSIS",
        action: "CREATE",
        payload,
        clientSyncId: compareSyncId,
      });
      setOfflineStatusMessage(
        "Saved to offline sync queue. It will automatically sync when you reconnect.",
      );
      return;
    }

    setIsSavingCompare(true);
    setSaveCompareError(null);

    try {
      const res = await fetch("/api/selling/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        analysis?: SavedSellingAnalysisDetailDto;
        deduplicated?: boolean;
        error?: string;
      };
      if (!res.ok || !json.analysis) {
        setSaveCompareError(json.error ?? "Unable to save selling analysis.");
        return;
      }

      setSaveCompareSuccess(json.analysis);
      if (!json.deduplicated) {
        setTotalSavedCount((c) => c + 1);
      }
    } catch {
      if (userId) {
        await offline.queueMutation({
          entityType: "ANALYSIS",
          action: "CREATE",
          payload,
          clientSyncId: compareSyncId,
        });
        setOfflineStatusMessage(
          "Network unavailable — queued analysis locally for safe sync.",
        );
      } else {
        setSaveCompareError("Network error while saving selling analysis.");
      }
    } finally {
      setIsSavingCompare(false);
    }
  }

  async function handleSaveComparisonDraftOffline() {
    if (!comparisonResult || !selectedCrop || !userId) return;
    await offline.saveDraft({
      draftType: "SELLING_CALCULATION",
      title:
        analysisTitle.trim() ||
        `${comparisonResult.crop.cropName} Offline Comparison (${comparisonResult.comparison.selectedQuantity} qtl)`,
      payload: {
        cropProfileId: selectedCrop.id,
        selectedQuantity: comparisonResult.comparison.selectedQuantity,
        comparison: comparisonResult.comparison,
        recommendation: comparisonResult.recommendation,
      },
    });
    setOfflineStatusMessage(
      "Saved local calculation draft to IndexedDB (open AI Advisor to manage offline drafts).",
    );
  }

  function handleSimOfferSelect(offerId: string) {
    setSimBaseOfferId(offerId);
    const offer = cropOffers.find((o) => o.id === offerId) ?? null;
    if (offer) {
      setSimForm(offerToSimulationForm(offer));
    }
    setSimResult(null);
    setSimError(null);
    setSaveSimSuccess(null);
    setSaveSimError(null);
  }

  function handleResetSimulation() {
    if (simBaseOffer) {
      setSimForm(offerToSimulationForm(simBaseOffer));
    }
    setSimResult(null);
    setSimError(null);
    setSaveSimSuccess(null);
    setSaveSimError(null);
  }

  function runLocalSimulation(): SimulateOfferResponse | null {
    if (!selectedCrop || !simBaseOffer) return null;
    const simulation = simulateOfferScenarioPure({
      baseOffer: toEngineOfferInput(simBaseOffer),
      selectedQuantity: parsedQuantity,
      overrides: {
        offeredPricePerQuintal: Number(simForm.offeredPricePerQuintal),
        transportCost: Number(simForm.transportCost),
        commissionCost: Number(simForm.commissionCost),
        packagingCost: Number(simForm.packagingCost),
        loadingCost: Number(simForm.loadingCost),
        storageCost: Number(simForm.storageCost),
        otherExpenses: Number(simForm.otherExpenses),
      },
    });
    return {
      crop: {
        id: selectedCrop.id,
        cropName: selectedCrop.cropName,
        variety: selectedCrop.variety,
        quantityQuintals: selectedCrop.quantityQuintals,
        productionSeason: selectedCrop.productionSeason,
        productionCostTotal: selectedCrop.productionCostTotal ?? null,
      },
      offerId: simBaseOffer.id,
      simulation,
    };
  }

  async function handleRunSimulation(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCrop || !simBaseOffer || quantityError) return;

    setIsSimulating(true);
    setSimError(null);
    setSaveSimSuccess(null);
    setSaveSimError(null);
    setOfflineStatusMessage(null);

    if (!offline.isOnline) {
      try {
        const localSim = runLocalSimulation();
        if (!localSim) {
          setSimError("Unable to run simulation offline.");
          return;
        }
        setSimResult(localSim);
        setSimSyncId(createSyncId());
        setOfflineStatusMessage(
          "What-If scenario calculated offline using the shared decimal finance engine.",
        );
      } catch (err) {
        setSimError(
          err instanceof Error
            ? err.message
            : "Unable to run What-if simulation offline.",
        );
      } finally {
        setIsSimulating(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/selling/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cropProfileId: selectedCrop.id,
          offerId: simBaseOffer.id,
          selectedQuantity: parsedQuantity,
          overrides: {
            offeredPricePerQuintal: Number(simForm.offeredPricePerQuintal),
            transportCost: Number(simForm.transportCost),
            commissionCost: Number(simForm.commissionCost),
            packagingCost: Number(simForm.packagingCost),
            loadingCost: Number(simForm.loadingCost),
            storageCost: Number(simForm.storageCost),
            otherExpenses: Number(simForm.otherExpenses),
          },
        }),
      });
      const json = (await res.json()) as SimulateOfferResponse & {
        error?: string;
      };
      if (!res.ok) {
        setSimError(json.error ?? "Unable to run What-if simulation.");
        return;
      }

      setSimResult(json);
      setSimSyncId(createSyncId());
    } catch {
      const localSim = runLocalSimulation();
      if (localSim) {
        setSimResult(localSim);
        setOfflineStatusMessage(
          "Network offline — calculated What-If scenario locally in browser.",
        );
      } else {
        setSimError("Network error while running simulation.");
      }
    } finally {
      setIsSimulating(false);
    }
  }

  async function handleSaveSimulation() {
    if (!simResult || !selectedCrop || !simBaseOffer) return;

    const payload = {
      cropProfileId: selectedCrop.id,
      selectedQuantity: simResult.simulation.selectedQuantity,
      title: simTitle.trim() || undefined,
      scenarioType: "WHAT_IF" as const,
      simulatedOffer: {
        offerId: simBaseOffer.id,
        overrides: {
          offeredPricePerQuintal:
            simResult.simulation.simulated.offeredPricePerQuintal,
          transportCost: simResult.simulation.simulated.expenses.transportCost,
          commissionCost:
            simResult.simulation.simulated.expenses.commissionCost,
          packagingCost: simResult.simulation.simulated.expenses.packagingCost,
          loadingCost: simResult.simulation.simulated.expenses.loadingCost,
          storageCost: simResult.simulation.simulated.expenses.storageCost,
          otherExpenses: simResult.simulation.simulated.expenses.otherExpenses,
        },
      },
      clientSyncId: simSyncId,
    };

    if (!offline.isOnline && userId) {
      await offline.queueMutation({
        entityType: "ANALYSIS",
        action: "CREATE",
        payload,
        clientSyncId: simSyncId,
      });
      setOfflineStatusMessage(
        "Queued What-If analysis locally for automatic sync once online.",
      );
      return;
    }

    setIsSavingSim(true);
    setSaveSimError(null);

    try {
      const res = await fetch("/api/selling/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        analysis?: SavedSellingAnalysisDetailDto;
        deduplicated?: boolean;
        error?: string;
      };
      if (!res.ok || !json.analysis) {
        setSaveSimError(
          json.error ?? "Unable to save simulated analysis right now.",
        );
        return;
      }

      setSaveSimSuccess(json.analysis);
      if (!json.deduplicated) {
        setTotalSavedCount((c) => c + 1);
      }
    } catch {
      if (userId) {
        await offline.queueMutation({
          entityType: "ANALYSIS",
          action: "CREATE",
          payload,
          clientSyncId: simSyncId,
        });
        setOfflineStatusMessage(
          "Network offline — queued What-If analysis for sync.",
        );
      } else {
        setSaveSimError("Network error while saving simulated analysis.");
      }
    } finally {
      setIsSavingSim(false);
    }
  }

  function handleDownloadComparisonReport() {
    if (!comparisonResult) return;
    const snapshot: SellingComparisonSnapshot = {
      calculationVersion: comparisonResult.comparison.calculationVersion,
      scenarioType: "COMPARISON",
      calculatedAt: new Date().toISOString(),
      cropSnapshot: comparisonResult.crop,
      selectedQuantity: comparisonResult.comparison.selectedQuantity,
      offersSnapshot: [],
      comparison: comparisonResult.comparison,
      simulation: null,
      recommendation: comparisonResult.recommendation,
    };
    downloadSellingReportHtml({
      title:
        analysisTitle.trim() ||
        `${comparisonResult.crop.cropName} Market Comparison`,
      snapshot,
    });
  }

  function handleDownloadSimulationReport() {
    if (!simResult) return;
    const simOffer = simResult.simulation.simulated;
    const snapshot: SellingComparisonSnapshot = {
      calculationVersion: simResult.simulation.calculationVersion,
      scenarioType: "WHAT_IF",
      calculatedAt: new Date().toISOString(),
      cropSnapshot: simResult.crop,
      selectedQuantity: simResult.simulation.selectedQuantity,
      offersSnapshot: [],
      comparison: {
        calculationVersion: simResult.simulation.calculationVersion,
        selectedQuantity: simResult.simulation.selectedQuantity,
        earningsLabel: simResult.simulation.earningsLabel,
        eligibleOffers: [simOffer],
        ineligibleOffers: [],
        allOffers: [simOffer],
        bestOffer: simOffer,
        secondBestOffer: null,
        lowestOffer: null,
        hasTieAtTop: false,
        allEligibleNegative: simOffer.isNegativeNetEarnings,
        advantageOverNext: 0,
        spreadVsLowest: 0,
        estimatedProductionProfit: null,
      },
      simulation: simResult.simulation,
      recommendation: {
        status: simOffer.isNegativeNetEarnings ? "ALL_NEGATIVE" : "RECOMMENDED",
        headline: `What-If Simulation for ${simOffer.marketName}`,
        summary: `Simulated Net Selling Earnings Before Production Costs: ${formatINR(simOffer.netSellingEarnings)} (${formatSignedINR(simResult.simulation.deltas.netSellingEarningsDelta)} vs. original offer).`,
        reasons: [
          `Original Offer Net Earnings: ${formatINR(simResult.simulation.original.netSellingEarnings)}.`,
          `Simulated Scenario Net Earnings: ${formatINR(simOffer.netSellingEarnings)}.`,
          `Gross Revenue Change: ${formatSignedINR(simResult.simulation.deltas.grossRevenueDelta)}.`,
          `Expense Change: ${formatSignedINR(simResult.simulation.deltas.totalExpensesDelta)}.`,
        ],
        guidanceSteps: [
          "Original market offer in your database was not modified by this simulation.",
        ],
        bestMarketName: simOffer.marketName,
        recommendedOfferId: simOffer.offerId,
        advantageOverNext: 0,
        isProfitable: simOffer.netSellingEarnings > 0,
        disclaimer:
          "Simulated deterministically from your adjusted price and expense inputs. Does not represent guaranteed profits or buyer commitments.",
      },
    };
    downloadSellingReportHtml({
      title:
        simTitle.trim() ||
        `${simResult.crop.cropName} What-If (${simOffer.marketName})`,
      snapshot,
    });
  }

  const inspectedOffer = useMemo(() => {
    if (!comparisonResult) return null;
    return (
      comparisonResult.comparison.allOffers.find(
        (o) => o.offerId === inspectedOfferId,
      ) ??
      comparisonResult.comparison.bestOffer ??
      comparisonResult.comparison.allOffers[0] ??
      null
    );
  }, [comparisonResult, inspectedOfferId]);

  // Empty state if user has no crop profiles
  if (crops.length === 0) {
    return (
      <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
          <Sprout className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-charcoal">
          Add a crop profile to start comparing offers
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
          The Smart Selling Engine uses your saved crop harvest quantity and
          user-entered buyer quotes to calculate transparent net earnings.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard/crops"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
          >
            Add Your First Crop
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {!offline.isOnline || offlineStatusMessage ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            {offlineStatusMessage ??
              "Offline mode active: deterministic comparisons and What-If simulations run in your browser from cached quotes; saving queues locally until online (deletes and Gemini AI require internet)."}
          </span>
          <Link
            href="/dashboard/advisor"
            className="font-bold text-forest underline"
          >
            Open AI &amp; Offline Advisor
          </Link>
        </div>
      ) : null}

      {/* Persistent Selected Crop & Quantity Banner */}
      <section className="rounded-xl border border-border-subtle bg-forest px-5 py-4 text-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
                Selected Crop
              </p>
              <p className="mt-0.5 text-lg font-bold text-white">
                {selectedCrop?.cropName}
                {selectedCrop?.variety ? ` (${selectedCrop.variety})` : ""}
              </p>
            </div>
            <div className="border-l border-white/20 pl-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
                Selling Quantity
              </p>
              <p className="mt-0.5 font-mono text-lg font-bold text-gold tabular-nums">
                {!quantityError && Number.isFinite(parsedQuantity)
                  ? formatQuintals(parsedQuantity)
                  : "Enter valid quantity"}
              </p>
            </div>
            <div className="border-l border-white/20 pl-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
                Saved Harvest Stock
              </p>
              <p className="mt-0.5 font-mono text-base font-semibold text-white/95 tabular-nums">
                {selectedCrop ? formatQuintals(selectedCrop.quantityQuintals) : "—"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/records"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <FileSpreadsheet className="h-4 w-4 text-gold" aria-hidden="true" />
              Saved Analyses ({totalSavedCount})
            </Link>
          </div>
        </div>
      </section>

      {/* Step A & B: Crop & Quantity Controls + Mode Selector */}
      <section className="rounded-xl border border-border-subtle bg-surface p-5">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <label
              htmlFor="selling-crop-select"
              className="block text-xs font-semibold text-charcoal"
            >
              1. Select Crop Profile
            </label>
            <select
              id="selling-crop-select"
              value={selectedCropId}
              onChange={(e) => handleCropChange(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            >
              {crops.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.cropName}
                  {crop.variety ? ` (${crop.variety})` : ""} —{" "}
                  {formatQuintals(crop.quantityQuintals)} ({crop.productionSeason})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="selling-quantity-input"
                className="block text-xs font-semibold text-charcoal"
              >
                2. Selling Quantity (quintals)
              </label>
              {selectedCrop ? (
                <button
                  type="button"
                  onClick={() =>
                    handleQuantityChange(String(selectedCrop.quantityQuintals))
                  }
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Use Full Harvest ({formatQuintals(selectedCrop.quantityQuintals)})
                </button>
              ) : null}
            </div>
            <input
              id="selling-quantity-input"
              type="number"
              step="0.01"
              min="0.01"
              max={selectedCrop?.quantityQuintals ?? undefined}
              value={selectedQuantityStr}
              onChange={(e) => handleQuantityChange(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
            />
          </div>

          <div className="lg:col-span-3">
            <span className="block text-xs font-semibold text-charcoal">
              3. Calculation Mode
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-border-subtle bg-background p-1">
              <button
                type="button"
                onClick={() => setActiveMode("compare")}
                className={
                  activeMode === "compare"
                    ? "flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-forest px-2.5 py-1.5 text-xs font-semibold text-white"
                    : "flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-text hover:text-charcoal"
                }
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                Compare
              </button>
              <button
                type="button"
                onClick={() => setActiveMode("what_if")}
                className={
                  activeMode === "what_if"
                    ? "flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-forest px-2.5 py-1.5 text-xs font-semibold text-white"
                    : "flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-text hover:text-charcoal"
                }
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                What-If
              </button>
            </div>
          </div>
        </div>

        {quantityError ? (
          <p role="alert" className="mt-2.5 text-xs font-medium text-red-700">
            {quantityError}
          </p>
        ) : null}
      </section>

      {/* No Offers Empty State for Selected Crop */}
      {cropOffers.length === 0 ? (
        <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
            <Scale className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-charcoal">
            No market offers recorded for {selectedCrop?.cropName}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-text">
            Enter at least one market quote and expected selling expenses for{" "}
            {selectedCrop?.cropName} to run deterministic comparisons and What-If
            simulations.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/dashboard/offers?cropProfileId=${selectedCropId}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
            >
              Add Market Offer for {selectedCrop?.cropName}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : activeMode === "compare" ? (
        <>
          {/* Step C: Select Available Market Offers */}
          <section className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="flex flex-col gap-3 border-b border-border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-charcoal">
                  Available Market Offers ({cropOffers.length})
                </h2>
                <p className="text-xs text-muted-text">
                  All quotes below are user-entered data. Select the offers you
                  want to compare for{" "}
                  {!quantityError ? formatQuintals(parsedQuantity) : "your crop"}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllOffers}
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-charcoal hover:bg-muted-surface"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearOfferSelection}
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-muted-text hover:bg-muted-surface"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {cropOffers.map((offer) => {
                const checked = selectedOfferIds.includes(offer.id);
                const insufficient =
                  !quantityError && offer.availableQuantity < parsedQuantity;
                return (
                  <label
                    key={offer.id}
                    className={
                      checked
                        ? "flex cursor-pointer items-start gap-3 rounded-xl border border-primary bg-muted-surface/50 p-4 transition-colors"
                        : "flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-background p-4 transition-colors hover:bg-muted-surface/30"
                    }
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOfferSelection(offer.id)}
                      className="mt-1 h-4 w-4 accent-forest"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-charcoal">
                          {offer.marketName}
                        </p>
                        <p className="font-mono text-sm font-bold text-forest tabular-nums">
                          {formatINR(offer.offeredPricePerQuintal)}/qtl
                        </p>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-text">
                        {offer.location || "Location not specified"}
                        {offer.buyerName ? ` · Buyer: ${offer.buyerName}` : ""} ·{" "}
                        {formatDateShort(offer.offerDate)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-text tabular-nums">
                        <span>
                          Available: {formatQuintals(offer.availableQuantity)}
                        </span>
                        <span>
                          Recorded Expenses: {formatINR(offer.totalExpenses)}
                        </span>
                        <span>Source: User-Entered Data</span>
                      </div>
                      {insufficient ? (
                        <p className="mt-1.5 text-xs font-medium text-amber-800">
                          Available stock is below{" "}
                          {formatQuintals(parsedQuantity)} — will be marked
                          ineligible in ranking.
                        </p>
                      ) : null}
                    </div>
                  </label>
                );
              })}
            </div>

            {compareError ? (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
              >
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
                <span>{compareError}</span>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-text">
                {selectedOfferIds.length} offer(s) selected for deterministic
                calculation.
              </p>
              <button
                type="button"
                disabled={
                  isComparing ||
                  Boolean(quantityError) ||
                  selectedOfferIds.length === 0
                }
                onClick={handleRunComparison}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isComparing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Calculating...
                  </>
                ) : (
                  <>
                    <Calculator className="h-4 w-4" aria-hidden="true" />
                    Compare Market Offers
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Comparison Results */}
          {comparisonResult ? (
            <div className="space-y-6">
              {/* F. Best Selling Recommendation */}
              <section
                aria-label="Selling recommendation"
                className={
                  comparisonResult.recommendation.status === "ALL_NEGATIVE" ||
                  comparisonResult.recommendation.status === "NO_ELIGIBLE_OFFERS"
                    ? "rounded-xl border border-amber-300 bg-amber-50/70 p-5"
                    : "rounded-xl border border-primary/40 bg-surface p-5"
                }
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div
                      className={
                        comparisonResult.recommendation.status === "ALL_NEGATIVE" ||
                        comparisonResult.recommendation.status ===
                          "NO_ELIGIBLE_OFFERS"
                          ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900"
                          : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest text-gold"
                      }
                    >
                      {comparisonResult.recommendation.status === "ALL_NEGATIVE" ||
                      comparisonResult.recommendation.status ===
                        "NO_ELIGIBLE_OFFERS" ? (
                        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Award className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                        {comparisonResult.comparison.earningsLabel} · Engine v
                        {comparisonResult.comparison.calculationVersion}
                      </p>
                      <h2 className="mt-0.5 text-lg font-bold text-charcoal">
                        {comparisonResult.recommendation.headline}
                      </h2>
                      <p className="mt-1 text-sm text-charcoal">
                        {comparisonResult.recommendation.summary}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-border-subtle pt-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Calculation Explanation
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                      {comparisonResult.recommendation.reasons.map(
                        (reason, index) => (
                          <li key={index}>{reason}</li>
                        ),
                      )}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Practical Verification Steps
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-charcoal">
                      {comparisonResult.recommendation.guidanceSteps.map(
                        (step, index) => (
                          <li key={index}>{step}</li>
                        ),
                      )}
                    </ul>
                  </div>
                </div>

                <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted-text">
                  {comparisonResult.recommendation.disclaimer}
                </p>
              </section>

              {/* D. Market Comparison Table & Mobile Cards */}
              <section className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
                <div className="border-b border-border-subtle px-5 py-4">
                  <h2 className="text-base font-bold text-charcoal">
                    Deterministic Market Comparison
                  </h2>
                  <p className="text-xs text-muted-text">
                    Comparing {comparisonResult.comparison.allOffers.length}{" "}
                    selected offer(s) for{" "}
                    {formatQuintals(comparisonResult.comparison.selectedQuantity)}{" "}
                    of {comparisonResult.crop.cropName}. Values represent{" "}
                    {comparisonResult.comparison.earningsLabel}.
                  </p>
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border-subtle bg-muted-surface/60 text-xs font-semibold text-muted-text">
                        <th className="px-4 py-3">Market &amp; Rank</th>
                        <th className="px-4 py-3 text-right">Price / qtl</th>
                        <th className="px-4 py-3 text-right">Available Qty</th>
                        <th className="px-4 py-3 text-right">Gross Revenue</th>
                        <th className="px-4 py-3 text-right">Total Expenses</th>
                        <th className="px-4 py-3 text-right">Net Earnings</th>
                        <th className="px-4 py-3 text-right">Net / qtl</th>
                        <th className="px-4 py-3 text-right">Breakdown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {comparisonResult.comparison.allOffers.map((offer) => (
                        <tr
                          key={offer.offerId}
                          className={
                            offer.rankTag === "BEST"
                              ? "bg-muted-surface/45"
                              : "hover:bg-muted-surface/25"
                          }
                        >
                          <td className="px-4 py-3.5">
                            <p className="font-semibold text-charcoal">
                              {offer.marketName}
                            </p>
                            <p className="text-xs text-muted-text">
                              {rankLabel(offer)}
                              {offer.location ? ` · ${offer.location}` : ""}
                            </p>
                            {offer.ineligibilityReason ? (
                              <p className="mt-0.5 text-xs text-amber-800">
                                {offer.ineligibilityReason}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                            {formatINR(offer.offeredPricePerQuintal)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                            {formatQuintals(offer.availableQuantity)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                            {formatINR(offer.grossRevenue)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-muted-text tabular-nums">
                            {formatINR(offer.totalExpenses)}
                          </td>
                          <td
                            className={
                              offer.isNegativeNetEarnings
                                ? "px-4 py-3.5 text-right font-mono font-bold text-red-700 tabular-nums"
                                : "px-4 py-3.5 text-right font-mono font-bold text-forest tabular-nums"
                            }
                          >
                            {formatINR(offer.netSellingEarnings)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                            {formatINR(offer.netEarningsPerQuintal)}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectedOfferId(offer.offerId)}
                              className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-2.5 text-xs font-semibold text-forest hover:bg-muted-surface"
                            >
                              {inspectedOffer?.offerId === offer.offerId
                                ? "Viewing"
                                : "Inspect"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="divide-y divide-border-subtle lg:hidden">
                  {comparisonResult.comparison.allOffers.map((offer) => (
                    <div key={offer.offerId} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-charcoal">
                            {offer.marketName}
                          </h3>
                          <p className="text-xs text-muted-text">
                            {rankLabel(offer)} ·{" "}
                            {formatINR(offer.offeredPricePerQuintal)}/qtl
                          </p>
                        </div>
                        <span
                          className={
                            offer.isNegativeNetEarnings
                              ? "font-mono text-sm font-bold text-red-700 tabular-nums"
                              : "font-mono text-sm font-bold text-forest tabular-nums"
                          }
                        >
                          {formatINR(offer.netSellingEarnings)}
                        </span>
                      </div>
                      {offer.ineligibilityReason ? (
                        <p className="text-xs text-amber-800">
                          {offer.ineligibilityReason}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-text tabular-nums">
                        <span>Gross: {formatINR(offer.grossRevenue)}</span>
                        <span>Expenses: {formatINR(offer.totalExpenses)}</span>
                        <span>
                          Net/qtl: {formatINR(offer.netEarningsPerQuintal)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectedOfferId(offer.offerId)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Inspect Expense Breakdown
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* E. Detailed Expense Breakdown */}
              {inspectedOffer ? (
                <section className="rounded-xl border border-border-subtle bg-surface p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-base font-bold text-charcoal">
                        Expense Breakdown — {inspectedOffer.marketName}
                      </h2>
                      <p className="text-xs text-muted-text">
                        Formula: Gross Revenue (
                        {formatINR(inspectedOffer.grossRevenue)}) − Total
                        Expenses ({formatINR(inspectedOffer.totalExpenses)}) ={" "}
                        {formatINR(inspectedOffer.netSellingEarnings)} (
                        {comparisonResult.comparison.earningsLabel})
                      </p>
                    </div>
                    <select
                      aria-label="Inspect expense breakdown for offer"
                      value={inspectedOffer.offerId}
                      onChange={(e) => setInspectedOfferId(e.target.value)}
                      className="min-h-10 rounded-xl border border-border-subtle bg-background px-3 py-1.5 text-xs font-medium text-charcoal"
                    >
                      {comparisonResult.comparison.allOffers.map((o) => (
                        <option key={o.offerId} value={o.offerId}>
                          {o.marketName} ({rankLabel(o)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      {
                        label: "Transportation Expense",
                        val: inspectedOffer.expenses.transportCost,
                      },
                      {
                        label: "Commission",
                        val: inspectedOffer.expenses.commissionCost,
                      },
                      {
                        label: "Packaging Expense",
                        val: inspectedOffer.expenses.packagingCost,
                      },
                      {
                        label: "Loading Expense",
                        val: inspectedOffer.expenses.loadingCost,
                      },
                      {
                        label: "Storage Expense",
                        val: inspectedOffer.expenses.storageCost,
                      },
                      {
                        label: "Other Expenses",
                        val: inspectedOffer.expenses.otherExpenses,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-xl border border-border-subtle bg-background px-4 py-3"
                      >
                        <dt className="text-xs font-medium text-muted-text">
                          {row.label}
                        </dt>
                        <dd className="font-mono text-sm font-semibold text-charcoal tabular-nums">
                          {formatINR(row.val)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}

              {/* Visualizations */}
              <SellingCharts
                comparison={comparisonResult.comparison}
                inspectedOffer={inspectedOffer}
              />

              {/* H & I. Save Analysis & Download Report */}
              <section className="rounded-xl border border-border-subtle bg-surface p-5">
                <h2 className="text-base font-bold text-charcoal">
                  Save Analysis &amp; Export Report
                </h2>
                <p className="mt-0.5 text-xs text-muted-text">
                  Saving preserves an immutable snapshot of this comparison in
                  your Selling Records, even if offers are edited or deleted
                  later.
                </p>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="analysis-title-input"
                      className="block text-xs font-semibold text-charcoal"
                    >
                      Analysis Title (Optional)
                    </label>
                    <input
                      id="analysis-title-input"
                      type="text"
                      maxLength={120}
                      value={analysisTitle}
                      onChange={(e) => setAnalysisTitle(e.target.value)}
                      placeholder={`${comparisonResult.crop.cropName} — ${comparisonResult.comparison.bestOffer?.marketName ?? "Market Comparison"} (${comparisonResult.comparison.selectedQuantity} qtl)`}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={
                        isSavingCompare ||
                        comparisonResult.comparison.eligibleOffers.length === 0
                      }
                      onClick={handleSaveComparison}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSavingCompare ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          {offline.isOnline ? "Save Analysis" : "Queue for Sync"}
                        </>
                      )}
                    </button>
                    {userId ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveComparisonDraftOffline()}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                      >
                        <Save className="h-4 w-4 text-primary" aria-hidden="true" />
                        Save Draft Offline
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleDownloadComparisonReport}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download Report
                    </button>
                  </div>
                </div>

                {saveCompareError ? (
                  <div
                    role="alert"
                    className="mt-3 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveCompareError}</span>
                  </div>
                ) : null}

                {saveCompareSuccess ? (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-muted-surface/70 px-4 py-3 text-sm text-forest"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Saved <strong>{saveCompareSuccess.title}</strong> to
                        your Selling Records.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <Link
                        href={`/dashboard/advisor?analysisId=${saveCompareSuccess.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-forest underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Explain in AI Advisor
                      </Link>
                      <Link
                        href="/dashboard/records"
                        className="text-xs font-bold underline"
                      >
                        Open Selling Records
                      </Link>
                    </div>
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}
        </>
      ) : (
        /* G. Interactive What-If Simulator Mode */
        <div className="space-y-6">
          <section className="rounded-xl border border-border-subtle bg-surface p-5">
            <div className="border-b border-border-subtle pb-4">
              <h2 className="text-base font-bold text-charcoal">
                What-If Scenario Simulator
              </h2>
              <p className="mt-0.5 text-xs text-muted-text">
                Adjust offered price, selling quantity, or expenses to test how
                changes affect net earnings. Your saved Market Offer in the
                database is never altered by simulation.
              </p>
            </div>

            <form onSubmit={handleRunSimulation} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="sim-base-offer"
                  className="block text-xs font-semibold text-charcoal"
                >
                  Select Base Market Offer (User-Entered Baseline)
                </label>
                <select
                  id="sim-base-offer"
                  value={simBaseOfferId}
                  onChange={(e) => handleSimOfferSelect(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
                >
                  {cropOffers.map((offer) => (
                    <option key={offer.id} value={offer.id}>
                      {offer.marketName} —{" "}
                      {formatINR(offer.offeredPricePerQuintal)}/qtl · Stock:{" "}
                      {formatQuintals(offer.availableQuantity)} · Expenses:{" "}
                      {formatINR(offer.totalExpenses)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="sim-price"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Offered Price / Quintal (₹)
                  </label>
                  <input
                    id="sim-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.offeredPricePerQuintal}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        offeredPricePerQuintal: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-transport"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Transportation Expense (₹)
                  </label>
                  <input
                    id="sim-transport"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.transportCost}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        transportCost: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-commission"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Commission (₹)
                  </label>
                  <input
                    id="sim-commission"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.commissionCost}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        commissionCost: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-packaging"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Packaging Expense (₹)
                  </label>
                  <input
                    id="sim-packaging"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.packagingCost}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        packagingCost: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-loading"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Loading Expense (₹)
                  </label>
                  <input
                    id="sim-loading"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.loadingCost}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        loadingCost: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-storage"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Storage Expense (₹)
                  </label>
                  <input
                    id="sim-storage"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.storageCost}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        storageCost: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-other"
                    className="block text-xs font-semibold text-charcoal"
                  >
                    Other Expenses (₹)
                  </label>
                  <input
                    id="sim-other"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={simForm.otherExpenses}
                    onChange={(e) =>
                      setSimForm((f) => ({
                        ...f,
                        otherExpenses: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                </div>
              </div>

              {simError ? (
                <div
                  role="alert"
                  className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
                >
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-red-700"
                    aria-hidden="true"
                  />
                  <span>{simError}</span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetSimulation}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset Scenario
                </button>
                <button
                  type="submit"
                  disabled={
                    isSimulating || !simBaseOffer || Boolean(quantityError)
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSimulating ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Simulating...
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      Run Simulation
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {simResult ? (
            <div className="space-y-6">
              <section className="rounded-xl border border-border-subtle bg-surface p-5">
                <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-bold text-charcoal">
                      Original vs. Simulated Scenario —{" "}
                      {simResult.simulation.original.marketName}
                    </h3>
                    <p className="text-xs text-muted-text">
                      Simulation only — original Market Offer in database
                      remains unchanged. Values show{" "}
                      {simResult.simulation.earningsLabel}.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-border-subtle bg-background p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Original Offer
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold text-charcoal tabular-nums">
                      {formatINR(
                        simResult.simulation.original.netSellingEarnings,
                      )}
                    </p>
                    <dl className="mt-3 space-y-1 text-xs text-muted-text tabular-nums">
                      <div className="flex justify-between">
                        <dt>Price / qtl</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.original.offeredPricePerQuintal,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Gross Revenue</dt>
                        <dd>
                          {formatINR(simResult.simulation.original.grossRevenue)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Total Expenses</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.original.totalExpenses,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Net / qtl</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.original.netEarningsPerQuintal,
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-primary bg-muted-surface/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-forest">
                      Simulated Scenario
                    </p>
                    <p
                      className={
                        simResult.simulation.simulated.isNegativeNetEarnings
                          ? "mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums"
                          : "mt-2 font-mono text-2xl font-bold text-forest tabular-nums"
                      }
                    >
                      {formatINR(
                        simResult.simulation.simulated.netSellingEarnings,
                      )}
                    </p>
                    <dl className="mt-3 space-y-1 text-xs text-charcoal tabular-nums">
                      <div className="flex justify-between">
                        <dt>Price / qtl</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.simulated
                              .offeredPricePerQuintal,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Gross Revenue</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.simulated.grossRevenue,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Total Expenses</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.simulated.totalExpenses,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Net / qtl</dt>
                        <dd>
                          {formatINR(
                            simResult.simulation.simulated
                              .netEarningsPerQuintal,
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-border-subtle bg-background p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-text">
                      Scenario Difference
                    </p>
                    <p
                      className={
                        simResult.simulation.deltas.netSellingEarningsDelta >= 0
                          ? "mt-2 font-mono text-2xl font-bold text-forest tabular-nums"
                          : "mt-2 font-mono text-2xl font-bold text-red-700 tabular-nums"
                      }
                    >
                      {formatSignedINR(
                        simResult.simulation.deltas.netSellingEarningsDelta,
                      )}
                    </p>
                    <dl className="mt-3 space-y-1 text-xs text-muted-text tabular-nums">
                      <div className="flex justify-between">
                        <dt>Gross Revenue Change</dt>
                        <dd>
                          {formatSignedINR(
                            simResult.simulation.deltas.grossRevenueDelta,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Expense Change</dt>
                        <dd>
                          {formatSignedINR(
                            simResult.simulation.deltas.totalExpensesDelta,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Net / qtl Change</dt>
                        <dd>
                          {formatSignedINR(
                            simResult.simulation.deltas
                              .netEarningsPerQuintalDelta,
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </section>

              <SimulationComparisonChart simulation={simResult.simulation} />

              <section className="rounded-xl border border-border-subtle bg-surface p-5">
                <h3 className="text-base font-bold text-charcoal">
                  Save Simulated Scenario
                </h3>
                <p className="mt-0.5 text-xs text-muted-text">
                  Explicitly save this What-If scenario as a separate historical
                  Selling Analysis record without modifying your original Market
                  Offer.
                </p>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="sim-title-input"
                      className="block text-xs font-semibold text-charcoal"
                    >
                      Scenario Title (Optional)
                    </label>
                    <input
                      id="sim-title-input"
                      type="text"
                      maxLength={120}
                      value={simTitle}
                      onChange={(e) => setSimTitle(e.target.value)}
                      placeholder={`${simResult.crop.cropName} What-If — ${simResult.simulation.original.marketName} (${simResult.simulation.selectedQuantity} qtl)`}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={isSavingSim}
                      onClick={handleSaveSimulation}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest disabled:opacity-50"
                    >
                      {isSavingSim ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          Save Simulated Analysis
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSimulationReport}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download Report
                    </button>
                  </div>
                </div>

                {saveSimError ? (
                  <div
                    role="alert"
                    className="mt-3 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveSimError}</span>
                  </div>
                ) : null}

                {saveSimSuccess ? (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-muted-surface/70 px-4 py-3 text-sm text-forest"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Saved <strong>{saveSimSuccess.title}</strong> to your
                        Selling Records.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <Link
                        href={`/dashboard/advisor?analysisId=${saveSimSuccess.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-forest underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Explain in AI Advisor
                      </Link>
                      <Link
                        href="/dashboard/records"
                        className="text-xs font-bold underline"
                      >
                        Open Selling Records
                      </Link>
                    </div>
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
