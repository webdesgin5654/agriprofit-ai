"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Info,
  Loader2,
  Plus,
  Scale,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  MarketOfferDto,
  PaginatedOffersResult,
} from "@/server/services/offer.service";
import type { OfferSortOption } from "@/server/validation/offer";
import {
  formatDateShort,
  formatINR,
  formatQuintals,
  toDateInputValue,
} from "@/lib/format";
import { useOfflineWorkspace } from "@/components/offline/useOfflineWorkspace";

interface CropOption {
  id: string;
  cropName: string;
  variety: string | null;
  quantityQuintals: number;
  productionSeason: string;
}

interface OffersManagerProps {
  userId?: string;
  initialData: PaginatedOffersResult;
  cropOptions: CropOption[];
  initialCropFilter?: string;
}

interface OfferFormState {
  cropProfileId: string;
  marketName: string;
  location: string;
  buyerName: string;
  offeredPricePerQuintal: string;
  availableQuantity: string;
  transportCost: string;
  commissionCost: string;
  packagingCost: string;
  loadingCost: string;
  storageCost: string;
  otherExpenses: string;
  offerDate: string;
  notes: string;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function OffersManager({
  userId,
  initialData,
  cropOptions,
  initialCropFilter = "ALL",
}: OffersManagerProps) {
  const offline = useOfflineWorkspace(userId);
  const [data, setData] = useState<PaginatedOffersResult>(initialData);
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState(initialCropFilter);
  const [marketFilter, setMarketFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<OfferSortOption>("date_desc");
  const [page, setPage] = useState(initialData.page);

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [formModalMode, setFormModalMode] = useState<"create" | "edit" | null>(
    null,
  );
  const [editingOffer, setEditingOffer] = useState<MarketOfferDto | null>(null);
  const [formState, setFormState] = useState<OfferFormState>({
    cropProfileId: cropOptions[0]?.id ?? "",
    marketName: "",
    location: "",
    buyerName: "",
    offeredPricePerQuintal: "",
    availableQuantity: cropOptions[0]
      ? String(cropOptions[0].quantityQuintals)
      : "",
    transportCost: "0",
    commissionCost: "0",
    packagingCost: "0",
    loadingCost: "0",
    storageCost: "0",
    otherExpenses: "0",
    offerDate: getTodayDateString(),
    notes: "",
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState<string>("");
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [viewingOffer, setViewingOffer] = useState<MarketOfferDto | null>(null);
  const [deletingOffer, setDeletingOffer] = useState<MarketOfferDto | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const isFormDirty =
    Boolean(formModalMode) &&
    initialFormSnapshot.length > 0 &&
    JSON.stringify(formState) !== initialFormSnapshot;

  const fetchOffers = useCallback(
    async (params: {
      searchVal: string;
      cropVal: string;
      marketVal: string;
      fromVal: string;
      toVal: string;
      sortVal: OfferSortOption;
      pageVal: number;
    }) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const qs = new URLSearchParams();
        if (params.searchVal.trim()) qs.set("search", params.searchVal.trim());
        if (params.cropVal !== "ALL") qs.set("cropProfileId", params.cropVal);
        if (params.marketVal !== "ALL") qs.set("marketName", params.marketVal);
        if (params.fromVal) qs.set("dateFrom", params.fromVal);
        if (params.toVal) qs.set("dateTo", params.toVal);
        qs.set("sortBy", params.sortVal);
        qs.set("page", String(params.pageVal));
        qs.set("pageSize", "10");

        const res = await fetch(`/api/offers?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as PaginatedOffersResult & {
          error?: string;
        };
        if (!res.ok) {
          setLoadError(json.error ?? "Unable to load market offers.");
          return;
        }
        setData(json);
      } catch {
        setLoadError("Network error while loading market offers.");
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const requestCloseFormModal = useCallback(() => {
    if (isSaving) return;
    if (isFormDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    setFormModalMode(null);
    setShowDiscardConfirm(false);
  }, [isFormDirty, isSaving]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (formModalMode) {
          requestCloseFormModal();
        }
        setViewingOffer(null);
        setDeletingOffer(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formModalMode, requestCloseFormModal]);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void fetchOffers({
      searchVal: search,
      cropVal: cropFilter,
      marketVal: marketFilter,
      fromVal: dateFrom,
      toVal: dateTo,
      sortVal: sortBy,
      pageVal: 1,
    });
  }

  function handleResetFilters() {
    setSearch("");
    setCropFilter("ALL");
    setMarketFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSortBy("date_desc");
    setPage(1);
    void fetchOffers({
      searchVal: "",
      cropVal: "ALL",
      marketVal: "ALL",
      fromVal: "",
      toVal: "",
      sortVal: "date_desc",
      pageVal: 1,
    });
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    void fetchOffers({
      searchVal: search,
      cropVal: cropFilter,
      marketVal: marketFilter,
      fromVal: dateFrom,
      toVal: dateTo,
      sortVal: sortBy,
      pageVal: nextPage,
    });
  }

  function openCreateModal() {
    const defaultCrop =
      cropOptions.find((c) => c.id === cropFilter) ?? cropOptions[0];
    const initialCreateForm: OfferFormState = {
      cropProfileId: defaultCrop?.id ?? "",
      marketName: "",
      location: "",
      buyerName: "",
      offeredPricePerQuintal: "",
      availableQuantity: defaultCrop
        ? String(defaultCrop.quantityQuintals)
        : "",
      transportCost: "0",
      commissionCost: "0",
      packagingCost: "0",
      loadingCost: "0",
      storageCost: "0",
      otherExpenses: "0",
      offerDate: getTodayDateString(),
      notes: "",
    };
    setEditingOffer(null);
    setFormState(initialCreateForm);
    setInitialFormSnapshot(JSON.stringify(initialCreateForm));
    setShowDiscardConfirm(false);
    setFieldErrors({});
    setFormError(null);
    setFormModalMode("create");
  }

  function openEditModal(offer: MarketOfferDto) {
    const initialEditForm: OfferFormState = {
      cropProfileId: offer.cropProfileId,
      marketName: offer.marketName,
      location: offer.location,
      buyerName: offer.buyerName ?? "",
      offeredPricePerQuintal: String(offer.offeredPricePerQuintal),
      availableQuantity: String(offer.availableQuantity),
      transportCost: String(offer.transportCost),
      commissionCost: String(offer.commissionCost),
      packagingCost: String(offer.packagingCost),
      loadingCost: String(offer.loadingCost),
      storageCost: String(offer.storageCost),
      otherExpenses: String(offer.otherExpenses),
      offerDate: toDateInputValue(offer.offerDate) || getTodayDateString(),
      notes: offer.notes ?? "",
    };
    setEditingOffer(offer);
    setFormState(initialEditForm);
    setInitialFormSnapshot(JSON.stringify(initialEditForm));
    setShowDiscardConfirm(false);
    setFieldErrors({});
    setFormError(null);
    setFormModalMode("edit");
  }

  async function handleSaveDraftLocally() {
    if (!userId) return;
    const title =
      formState.marketName.trim() ||
      (formModalMode === "edit" && editingOffer
        ? `${editingOffer.marketName} Offer Draft`
        : "Untitled Market Offer Draft");
    await offline.saveDraft({
      draftType: "OFFER",
      title,
      payload: {
        mode: formModalMode,
        offerId: editingOffer?.id ?? null,
        ...formState,
      },
    });
    setShowDiscardConfirm(false);
    setFormModalMode(null);
    setBanner({
      type: "success",
      text: "Market offer draft saved locally in IndexedDB (manage drafts in AI Advisor).",
    });
  }

  async function handleSaveOffer(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const localErrors: Record<string, string> = {};
    if (!formState.cropProfileId) {
      localErrors.cropProfileId = "Select an associated crop profile.";
    }
    if (formState.marketName.trim().length < 2) {
      localErrors.marketName = "Market name must be at least 2 characters.";
    }
    if (formState.location.trim().length < 2) {
      localErrors.location = "Market location must be at least 2 characters.";
    }
    const price = Number(formState.offeredPricePerQuintal);
    if (!Number.isFinite(price) || price <= 0) {
      localErrors.offeredPricePerQuintal =
        "Offered price must be greater than ₹0.";
    }
    const qty = Number(formState.availableQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      localErrors.availableQuantity =
        "Available quantity must be greater than 0 quintals.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    const basePayload = {
      cropProfileId: formState.cropProfileId,
      marketName: formState.marketName.trim(),
      location: formState.location.trim(),
      buyerName: formState.buyerName.trim() || null,
      offeredPricePerQuintal: price,
      availableQuantity: qty,
      transportCost: Number(formState.transportCost || 0),
      commissionCost: Number(formState.commissionCost || 0),
      packagingCost: Number(formState.packagingCost || 0),
      loadingCost: Number(formState.loadingCost || 0),
      storageCost: Number(formState.storageCost || 0),
      otherExpenses: Number(formState.otherExpenses || 0),
      offerDate: formState.offerDate,
      notes: formState.notes.trim() || null,
    };

    const isEdit = formModalMode === "edit" && editingOffer;

    if (!offline.isOnline && userId) {
      await offline.queueMutation({
        entityType: "OFFER",
        action: isEdit ? "UPDATE" : "CREATE",
        entityId: isEdit ? editingOffer.id : undefined,
        expectedUpdatedAt: isEdit ? editingOffer.updatedAt : undefined,
        payload: basePayload,
      });
      setShowDiscardConfirm(false);
      setFormModalMode(null);
      setBanner({
        type: "success",
        text: isEdit
          ? "Offline offer edit queued locally. It will sync with conflict protection once online."
          : "Offline market offer queued locally. It will sync automatically once online.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const payload = isEdit
        ? { ...basePayload, expectedUpdatedAt: editingOffer.updatedAt }
        : basePayload;

      const url = isEdit ? `/api/offers/${editingOffer.id}` : "/api/offers";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        error?: string;
        code?: string;
        fieldErrors?: Record<string, string[]>;
      };

      if (!res.ok) {
        if (json.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, msgs] of Object.entries(json.fieldErrors)) {
            if (msgs[0]) mapped[k] = msgs[0];
          }
          setFieldErrors(mapped);
        }
        setFormError(
          res.status === 409 || json.code === "SYNC_CONFLICT"
            ? "This market offer was updated elsewhere. Refresh or resolve conflicts in AI Advisor."
            : (json.error ?? "Unable to save market offer."),
        );
        return;
      }

      setShowDiscardConfirm(false);
      setFormModalMode(null);
      setBanner({
        type: "success",
        text: isEdit
          ? "Market offer updated successfully."
          : "User-entered market offer saved.",
      });
      await fetchOffers({
        searchVal: search,
        cropVal: cropFilter,
        marketVal: marketFilter,
        fromVal: dateFrom,
        toVal: dateTo,
        sortVal: sortBy,
        pageVal: page,
      });
    } catch {
      if (userId) {
        await offline.queueMutation({
          entityType: "OFFER",
          action: isEdit ? "UPDATE" : "CREATE",
          entityId: isEdit ? editingOffer.id : undefined,
          expectedUpdatedAt: isEdit ? editingOffer.updatedAt : undefined,
          payload: basePayload,
        });
        setShowDiscardConfirm(false);
        setFormModalMode(null);
        setBanner({
          type: "success",
          text: "Connection dropped — market offer changes were safely queued in IndexedDB.",
        });
      } else {
        setFormError("Network error while saving market offer.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingOffer) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/offers/${deletingOffer.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error ?? "Unable to delete market offer.",
        });
        setDeletingOffer(null);
        return;
      }

      setDeletingOffer(null);
      setBanner({
        type: "success",
        text: "Market offer deleted.",
      });
      await fetchOffers({
        searchVal: search,
        cropVal: cropFilter,
        marketVal: marketFilter,
        fromVal: dateFrom,
        toVal: dateTo,
        sortVal: sortBy,
        pageVal: page,
      });
    } catch {
      setBanner({
        type: "error",
        text: "Network error while deleting market offer.",
      });
      setDeletingOffer(null);
    } finally {
      setIsDeleting(false);
    }
  }

  const previewExpenseTotal =
    Number(formState.transportCost || 0) +
    Number(formState.commissionCost || 0) +
    Number(formState.packagingCost || 0) +
    Number(formState.loadingCost || 0) +
    Number(formState.storageCost || 0) +
    Number(formState.otherExpenses || 0);

  const previewGross =
    Number(formState.offeredPricePerQuintal || 0) *
    Number(formState.availableQuantity || 0);

  const hasActiveFilters =
    search.trim().length > 0 ||
    cropFilter !== "ALL" ||
    marketFilter !== "ALL" ||
    dateFrom.length > 0 ||
    dateTo.length > 0 ||
    sortBy !== "date_desc";

  return (
    <div className="space-y-6">
      {/* Transparency Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-muted-surface/70 px-4 py-3 text-xs text-muted-text sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-charcoal">
            User-Provided Data:
          </strong>{" "}
          All market offers recorded here are manually entered by you from
          buyers, mandis, or FPO quotes—never generated or estimated by AI.
        </span>
      </div>

      {/* Feedback Banner */}
      {banner ? (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={
            banner.type === "success"
              ? "flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-muted-surface px-4 py-3 text-sm font-medium text-forest"
              : "flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          }
        >
          <div className="flex items-center gap-2.5">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Top Action + Search & Filters */}
      <section className="rounded-xl border border-border-subtle bg-surface p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-charcoal">
              Recorded Market Offers ({data.total})
            </h2>
            <p className="text-xs text-muted-text">
              Track buyer quotes, per-quintal rates, and itemized selling expenses.
            </p>
          </div>
          {cropOptions.length > 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Market Offer</span>
            </button>
          ) : (
            <Link
              href="/dashboard/crops"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Crop First</span>
            </Link>
          )}
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label htmlFor="offer-search" className="sr-only">
              Search market offers
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <input
                id="offer-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search market, buyer, location..."
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-background py-2 pr-3 pl-9 text-sm text-charcoal placeholder:text-muted-text/70"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="offer-crop-filter" className="sr-only">
              Filter by crop
            </label>
            <select
              id="offer-crop-filter"
              value={cropFilter}
              onChange={(e) => {
                const next = e.target.value;
                setCropFilter(next);
                setPage(1);
                void fetchOffers({
                  searchVal: search,
                  cropVal: next,
                  marketVal: marketFilter,
                  fromVal: dateFrom,
                  toVal: dateTo,
                  sortVal: sortBy,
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
            <label htmlFor="offer-market-filter" className="sr-only">
              Filter by market
            </label>
            <select
              id="offer-market-filter"
              value={marketFilter}
              onChange={(e) => {
                const next = e.target.value;
                setMarketFilter(next);
                setPage(1);
                void fetchOffers({
                  searchVal: search,
                  cropVal: cropFilter,
                  marketVal: next,
                  fromVal: dateFrom,
                  toVal: dateTo,
                  sortVal: sortBy,
                  pageVal: 1,
                });
              }}
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            >
              <option value="ALL">All Markets</option>
              {data.distinctMarkets.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="offer-sort" className="sr-only">
              Sort offers
            </label>
            <select
              id="offer-sort"
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as OfferSortOption;
                setSortBy(next);
                setPage(1);
                void fetchOffers({
                  searchVal: search,
                  cropVal: cropFilter,
                  marketVal: marketFilter,
                  fromVal: dateFrom,
                  toVal: dateTo,
                  sortVal: next,
                  pageVal: 1,
                });
              }}
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            >
              <option value="date_desc">Date: Newest</option>
              <option value="date_asc">Date: Oldest</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="price_asc">Price: Low to High</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-3">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Offer date from"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-2.5 py-2 text-xs text-charcoal"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Offer date to"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-2.5 py-2 text-xs text-charcoal"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-muted-surface px-3 py-2 text-sm font-semibold text-forest hover:bg-border-subtle/50 whitespace-nowrap"
            >
              Go
            </button>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-2.5 py-2 text-xs font-medium text-muted-text hover:text-charcoal whitespace-nowrap"
              >
                Reset
              </button>
            ) : null}
          </div>
        </form>
      </section>

      {loadError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-lg bg-muted-surface"
            />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
            <Scale className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-charcoal">
            {hasActiveFilters
              ? "No matching market offers found"
              : cropOptions.length === 0
                ? "Create a crop profile before adding offers"
                : "No market offers recorded yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-text">
            {hasActiveFilters
              ? "Try adjusting your crop, market, or date filters."
              : cropOptions.length === 0
                ? "Every market offer links to one of your saved crop profiles. Add a crop batch first to start logging quotes."
                : "Record quotes from local mandis, traders, FPOs, or buyers along with transport and commission costs."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Clear Filters
              </button>
            ) : cropOptions.length === 0 ? (
              <Link
                href="/dashboard/crops"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Go to My Crops</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Record First Market Offer</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-muted-surface/60 text-xs font-semibold text-muted-text">
                  <th className="px-4 py-3">Market &amp; Crop</th>
                  <th className="px-4 py-3 text-right">Rate / qtl</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Total Expenses</th>
                  <th className="px-4 py-3">Offer Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.items.map((offer) => (
                  <tr
                    key={offer.id}
                    className="transition-colors hover:bg-muted-surface/35"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-charcoal">
                        {offer.marketName}
                      </p>
                      <p className="text-xs text-muted-text">
                        {offer.cropName} · {offer.location}
                        {offer.buyerName ? ` · Buyer: ${offer.buyerName}` : ""} ·{" "}
                        <span className="font-medium text-forest">
                          User-Entered Data
                        </span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-forest tabular-nums">
                      {formatINR(offer.offeredPricePerQuintal)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                      {formatQuintals(offer.availableQuantity)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                      {formatINR(offer.totalExpenses)}
                    </td>
                    <td className="px-4 py-3.5 text-muted-text tabular-nums">
                      {formatDateShort(offer.offerDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingOffer(offer)}
                          aria-label={`View offer at ${offer.marketName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-charcoal"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(offer)}
                          aria-label={`Edit offer at ${offer.marketName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-forest"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingOffer(offer)}
                          aria-label={`Delete offer at ${offer.marketName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-red-50 hover:text-red-700"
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

          {/* Mobile / Tablet Card List */}
          <div className="divide-y divide-border-subtle lg:hidden">
            {data.items.map((offer) => (
              <div key={offer.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-charcoal">
                      {offer.marketName}
                    </h3>
                    <p className="text-xs text-muted-text">
                      {offer.cropName} · {offer.location}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-forest tabular-nums">
                    {formatINR(offer.offeredPricePerQuintal)}/qtl
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-text">
                  <span>Qty: {formatQuintals(offer.availableQuantity)}</span>
                  <span className="text-right tabular-nums">
                    Expenses: {formatINR(offer.totalExpenses)}
                  </span>
                  <span>Date: {formatDateShort(offer.offerDate)}</span>
                  <span className="text-right font-medium text-forest">
                    User-Entered Data
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setViewingOffer(offer)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 py-1.5 text-xs font-semibold text-charcoal"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(offer)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 py-1.5 text-xs font-semibold text-forest"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingOffer(offer)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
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
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 font-semibold text-charcoal hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => handlePageChange(data.page + 1)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-border-subtle px-3 font-semibold text-charcoal hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* Create / Edit Offer Modal */}
      {formModalMode ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div>
                <h2 id="offer-modal-title" className="text-lg font-bold text-charcoal">
                  {formModalMode === "edit"
                    ? "Edit Market Offer"
                    : "Record Market Offer"}
                </h2>
                <p className="text-xs text-muted-text">
                  Saved as user-entered data linked to your crop profile.
                </p>
              </div>
              <button
                type="button"
                onClick={requestCloseFormModal}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-muted-text hover:bg-muted-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveOffer} noValidate className="mt-4 space-y-4">
              {formError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="offer-cropProfileId"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Associated crop <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="offer-cropProfileId"
                    value={formState.cropProfileId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const matched = cropOptions.find((c) => c.id === nextId);
                      setFormState((p) => ({
                        ...p,
                        cropProfileId: nextId,
                        availableQuantity:
                          formModalMode === "create" && matched
                            ? String(matched.quantityQuintals)
                            : p.availableQuantity,
                      }));
                    }}
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  >
                    {cropOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.cropName}
                        {c.variety ? ` (${c.variety})` : ""} —{" "}
                        {c.quantityQuintals} qtl
                      </option>
                    ))}
                  </select>
                  {fieldErrors.cropProfileId ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.cropProfileId}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="offer-offerDate"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Offer date <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="offer-offerDate"
                    type="date"
                    required
                    value={formState.offerDate}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, offerDate: e.target.value }))
                    }
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.offerDate ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.offerDate}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="offer-marketName"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Market name <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="offer-marketName"
                    type="text"
                    required
                    value={formState.marketName}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, marketName: e.target.value }))
                    }
                    placeholder="e.g. Patna Bazar Samiti"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.marketName ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.marketName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="offer-location"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Market location <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="offer-location"
                    type="text"
                    required
                    value={formState.location}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, location: e.target.value }))
                    }
                    placeholder="e.g. Patna, Bihar"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.location ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.location}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="offer-buyerName"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Buyer name (optional)
                  </label>
                  <input
                    id="offer-buyerName"
                    type="text"
                    value={formState.buyerName}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, buyerName: e.target.value }))
                    }
                    placeholder="e.g. Maa Annapurna Traders"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.buyerName ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.buyerName}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="offer-price"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Offered price per quintal (₹){" "}
                    <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="offer-price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formState.offeredPricePerQuintal}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        offeredPricePerQuintal: e.target.value,
                      }))
                    }
                    placeholder="e.g. 2425"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                  {fieldErrors.offeredPricePerQuintal ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.offeredPricePerQuintal}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="offer-qty"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Available quantity (quintals){" "}
                    <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="offer-qty"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formState.availableQuantity}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        availableQuantity: e.target.value,
                      }))
                    }
                    placeholder="e.g. 40"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                  {fieldErrors.availableQuantity ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.availableQuantity}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Selling Expenses */}
              <div className="border-t border-border-subtle pt-4">
                <h3 className="text-sm font-bold text-charcoal">
                  Selling Expenses (₹)
                </h3>
                <p className="text-xs text-muted-text">
                  Enter estimated or quoted costs for this offer.
                </p>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      ["transportCost", "Transportation"],
                      ["commissionCost", "Commission"],
                      ["packagingCost", "Packaging"],
                      ["loadingCost", "Loading"],
                      ["storageCost", "Storage"],
                      ["otherExpenses", "Other expenses"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label
                        htmlFor={`offer-${key}`}
                        className="block text-xs font-semibold text-charcoal"
                      >
                        {label} (₹)
                      </label>
                      <input
                        id={`offer-${key}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={formState[key]}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, [key]: e.target.value }))
                        }
                        className="mt-1 min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 py-1.5 font-mono text-sm text-charcoal tabular-nums"
                      />
                      {fieldErrors[key] ? (
                        <p className="mt-1 text-xs font-medium text-red-700">
                          {fieldErrors[key]}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Arithmetic Preview */}
              <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted-surface p-3 text-xs">
                <div>
                  <span className="text-muted-text">Gross Value</span>
                  <p className="mt-0.5 font-mono font-bold text-charcoal tabular-nums">
                    {formatINR(previewGross)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-text">Total Expenses</span>
                  <p className="mt-0.5 font-mono font-bold text-charcoal tabular-nums">
                    {formatINR(previewExpenseTotal)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-text">Est. Net Payout</span>
                  <p className="mt-0.5 font-mono font-bold text-forest tabular-nums">
                    {formatINR(previewGross - previewExpenseTotal)}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="offer-notes"
                  className="block text-sm font-semibold text-charcoal"
                >
                  Offer notes (optional)
                </label>
                <textarea
                  id="offer-notes"
                  rows={2}
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, notes: e.target.value }))
                  }
                  placeholder="Weighing terms, payment timeline, or transport notes..."
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                />
              </div>

              {showDiscardConfirm ? (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
                >
                  <p className="font-semibold">
                    You have unsaved changes in this market offer form.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDiscardConfirm(false)}
                      className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 font-semibold text-charcoal"
                    >
                      Continue Editing
                    </button>
                    {userId ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveDraftLocally()}
                        className="rounded-lg bg-forest px-3 py-1.5 font-semibold text-white"
                      >
                        Save Local Draft
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setShowDiscardConfirm(false);
                        setFormModalMode(null);
                      }}
                      className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white"
                    >
                      Discard Changes
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-4">
                {userId && isFormDirty ? (
                  <button
                    type="button"
                    onClick={() => void handleSaveDraftLocally()}
                    className="mr-auto inline-flex min-h-11 items-center rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-xs font-semibold text-forest hover:bg-muted-surface"
                  >
                    Save Local Draft
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={requestCloseFormModal}
                  className="inline-flex min-h-11 items-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-forest disabled:opacity-60"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>
                      {formModalMode === "edit" ? "Save Changes" : "Save Offer"}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* View Offer Detail Modal */}
      {viewingOffer ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-offer-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div>
                <h2 id="view-offer-title" className="text-lg font-bold text-charcoal">
                  {viewingOffer.marketName}
                </h2>
                <p className="text-xs text-muted-text">
                  {viewingOffer.cropName} · {viewingOffer.location} · User-Entered Data
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingOffer(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-muted-text hover:bg-muted-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Buyer Name</dt>
                <dd className="font-medium text-charcoal">
                  {viewingOffer.buyerName ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Offer Date</dt>
                <dd className="font-medium text-charcoal tabular-nums">
                  {formatDateShort(viewingOffer.offerDate)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Offered Price / Quintal</dt>
                <dd className="font-mono font-semibold text-forest tabular-nums">
                  {formatINR(viewingOffer.offeredPricePerQuintal)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Available Quantity</dt>
                <dd className="font-mono font-semibold text-charcoal tabular-nums">
                  {formatQuintals(viewingOffer.availableQuantity)}
                </dd>
              </div>

              <div className="border-t border-border-subtle pt-3">
                <p className="mb-2 text-xs font-semibold text-muted-text uppercase">
                  Selling Expense Breakdown
                </p>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Transportation</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.transportCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Commission</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.commissionCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Packaging</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.packagingCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Loading</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.loadingCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Storage</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.storageCost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">Other Expenses</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(viewingOffer.otherExpenses)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-border-subtle pt-3">
                <div className="flex justify-between">
                  <dt className="text-muted-text">Estimated Gross Revenue</dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {formatINR(viewingOffer.estimatedGrossRevenue)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-text">Total Selling Expenses</dt>
                  <dd className="font-mono font-semibold tabular-nums">
                    {formatINR(viewingOffer.totalExpenses)}
                  </dd>
                </div>
                <div className="flex justify-between text-base font-bold text-forest">
                  <dt>Estimated Net Earnings</dt>
                  <dd className="font-mono tabular-nums">
                    {formatINR(viewingOffer.estimatedNetValue)}
                  </dd>
                </div>
              </div>

              {viewingOffer.notes ? (
                <div className="border-t border-border-subtle pt-3">
                  <dt className="text-xs font-semibold text-muted-text">Notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-charcoal">
                    {viewingOffer.notes}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-6 flex justify-end border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => setViewingOffer(null)}
                className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle px-4 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Offer Confirmation Modal */}
      {deletingOffer ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-offer-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <h2 id="delete-offer-title" className="text-lg font-bold text-charcoal">
              Delete Market Offer?
            </h2>
            <p className="mt-2 text-sm text-muted-text">
              Are you sure you want to delete the offer from{" "}
              <span className="font-semibold text-charcoal">
                {deletingOffer.marketName}
              </span>{" "}
              ({formatINR(deletingOffer.offeredPricePerQuintal)}/qtl for{" "}
              {deletingOffer.cropName})?
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingOffer(null)}
                className="inline-flex min-h-11 items-center rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Offer</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
