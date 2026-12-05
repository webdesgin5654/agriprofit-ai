"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Search,
  Sprout,
  Trash2,
  X,
} from "lucide-react";
import type {
  CropProfileDto,
  PaginatedCropsResult,
} from "@/server/services/crop.service";
import { PRODUCTION_SEASONS } from "@/server/validation/crop";
import {
  formatDateShort,
  formatINR,
  formatQuintals,
  toDateInputValue,
} from "@/lib/format";
import { useOfflineWorkspace } from "@/components/offline/useOfflineWorkspace";

interface CropsManagerProps {
  userId?: string;
  initialData: PaginatedCropsResult;
}

interface CropFormState {
  cropName: string;
  variety: string;
  quantityQuintals: string;
  productionSeason: string;
  harvestDate: string;
  productionCostTotal: string;
  notes: string;
}

const EMPTY_FORM: CropFormState = {
  cropName: "",
  variety: "",
  quantityQuintals: "",
  productionSeason: "Rabi",
  harvestDate: "",
  productionCostTotal: "",
  notes: "",
};

export function CropsManager({ userId, initialData }: CropsManagerProps) {
  const offline = useOfflineWorkspace(userId);
  const [data, setData] = useState<PaginatedCropsResult>(initialData);
  const [search, setSearch] = useState("");
  const [season, setSeason] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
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
  const [editingCrop, setEditingCrop] = useState<CropProfileDto | null>(null);
  const [formState, setFormState] = useState<CropFormState>(EMPTY_FORM);
  const [initialFormSnapshot, setInitialFormSnapshot] = useState<string>(() =>
    JSON.stringify(EMPTY_FORM),
  );
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [viewingCrop, setViewingCrop] = useState<CropProfileDto | null>(null);
  const [deletingCrop, setDeletingCrop] = useState<CropProfileDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isFormDirty = JSON.stringify(formState) !== initialFormSnapshot;

  const fetchCrops = useCallback(
    async (params: {
      searchVal: string;
      seasonVal: string;
      fromVal: string;
      toVal: string;
      pageVal: number;
    }) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const qs = new URLSearchParams();
        if (params.searchVal.trim()) qs.set("search", params.searchVal.trim());
        if (params.seasonVal !== "ALL") qs.set("season", params.seasonVal);
        if (params.fromVal) qs.set("dateFrom", params.fromVal);
        if (params.toVal) qs.set("dateTo", params.toVal);
        qs.set("page", String(params.pageVal));
        qs.set("pageSize", "10");

        const res = await fetch(`/api/crops?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as PaginatedCropsResult & {
          error?: string;
        };
        if (!res.ok) {
          setLoadError(json.error ?? "Unable to load crop profiles.");
          return;
        }
        setData(json);
      } catch {
        setLoadError("Network error while loading crop profiles.");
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
        setViewingCrop(null);
        setDeletingCrop(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formModalMode, requestCloseFormModal]);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    void fetchCrops({
      searchVal: search,
      seasonVal: season,
      fromVal: dateFrom,
      toVal: dateTo,
      pageVal: 1,
    });
  }

  function handleResetFilters() {
    setSearch("");
    setSeason("ALL");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    void fetchCrops({
      searchVal: "",
      seasonVal: "ALL",
      fromVal: "",
      toVal: "",
      pageVal: 1,
    });
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    void fetchCrops({
      searchVal: search,
      seasonVal: season,
      fromVal: dateFrom,
      toVal: dateTo,
      pageVal: nextPage,
    });
  }

  function openCreateModal() {
    setEditingCrop(null);
    setFormState(EMPTY_FORM);
    setInitialFormSnapshot(JSON.stringify(EMPTY_FORM));
    setShowDiscardConfirm(false);
    setFieldErrors({});
    setFormError(null);
    setFormModalMode("create");
  }

  function openEditModal(crop: CropProfileDto) {
    const initialEditForm: CropFormState = {
      cropName: crop.cropName,
      variety: crop.variety ?? "",
      quantityQuintals: String(crop.quantityQuintals),
      productionSeason: crop.productionSeason,
      harvestDate: toDateInputValue(crop.harvestDate),
      productionCostTotal:
        crop.productionCostTotal !== null
          ? String(crop.productionCostTotal)
          : "",
      notes: crop.notes ?? "",
    };
    setEditingCrop(crop);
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
      formState.cropName.trim() ||
      (formModalMode === "edit" && editingCrop
        ? `${editingCrop.cropName} Draft`
        : "Untitled Crop Draft");
    await offline.saveDraft({
      draftType: "CROP",
      title,
      payload: {
        mode: formModalMode,
        cropId: editingCrop?.id ?? null,
        ...formState,
      },
    });
    setShowDiscardConfirm(false);
    setFormModalMode(null);
    setBanner({
      type: "success",
      text: "Crop draft saved locally in IndexedDB (manage drafts in AI Advisor).",
    });
  }

  async function handleSaveCrop(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const trimmedName = formState.cropName.trim();
    const qty = Number(formState.quantityQuintals);
    const trimmedCost = formState.productionCostTotal.trim();
    const parsedCost = trimmedCost.length > 0 ? Number(trimmedCost) : null;
    const localErrors: Record<string, string> = {};
    if (trimmedName.length < 2) {
      localErrors.cropName = "Crop name must be at least 2 characters.";
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      localErrors.quantityQuintals = "Quantity must be greater than 0 quintals.";
    }
    if (
      parsedCost !== null &&
      (!Number.isFinite(parsedCost) || parsedCost < 0 || parsedCost > 100000000)
    ) {
      localErrors.productionCostTotal =
        "Total production cost must be ₹0 or greater.";
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    const basePayload = {
      cropName: trimmedName,
      variety: formState.variety.trim() || null,
      quantityQuintals: qty,
      productionSeason: formState.productionSeason,
      harvestDate: formState.harvestDate || null,
      productionCostTotal: parsedCost,
      notes: formState.notes.trim() || null,
    };

    const isEdit = formModalMode === "edit" && editingCrop;

    if (!offline.isOnline && userId) {
      await offline.queueMutation({
        entityType: "CROP",
        action: isEdit ? "UPDATE" : "CREATE",
        entityId: isEdit ? editingCrop.id : undefined,
        expectedUpdatedAt: isEdit ? editingCrop.updatedAt : undefined,
        payload: basePayload,
      });
      setShowDiscardConfirm(false);
      setFormModalMode(null);
      setBanner({
        type: "success",
        text: isEdit
          ? "Offline edit queued locally. It will sync with conflict protection once online."
          : "Offline crop profile queued locally. It will sync automatically once online.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const payload = isEdit
        ? { ...basePayload, expectedUpdatedAt: editingCrop.updatedAt }
        : basePayload;

      const url = isEdit ? `/api/crops/${editingCrop.id}` : "/api/crops";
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
            ? "This crop profile was updated elsewhere. Close and reopen the list or resolve conflicts in AI Advisor."
            : (json.error ?? "Unable to save crop profile."),
        );
        return;
      }

      setShowDiscardConfirm(false);
      setFormModalMode(null);
      setBanner({
        type: "success",
        text: isEdit
          ? "Crop profile updated successfully."
          : "Crop profile added to your workspace.",
      });
      await fetchCrops({
        searchVal: search,
        seasonVal: season,
        fromVal: dateFrom,
        toVal: dateTo,
        pageVal: page,
      });
    } catch {
      if (userId) {
        await offline.queueMutation({
          entityType: "CROP",
          action: isEdit ? "UPDATE" : "CREATE",
          entityId: isEdit ? editingCrop.id : undefined,
          expectedUpdatedAt: isEdit ? editingCrop.updatedAt : undefined,
          payload: basePayload,
        });
        setShowDiscardConfirm(false);
        setFormModalMode(null);
        setBanner({
          type: "success",
          text: "Connection dropped — crop changes were safely queued in IndexedDB.",
        });
      } else {
        setFormError("Network error while saving crop profile.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCrop) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/crops/${deletingCrop.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({
          type: "error",
          text: json.error ?? "Unable to delete crop profile.",
        });
        setDeletingCrop(null);
        return;
      }

      setDeletingCrop(null);
      setBanner({
        type: "success",
        text: "Crop profile deleted.",
      });
      await fetchCrops({
        searchVal: search,
        seasonVal: season,
        fromVal: dateFrom,
        toVal: dateTo,
        pageVal: page,
      });
    } catch {
      setBanner({
        type: "error",
        text: "Network error while deleting crop profile.",
      });
      setDeletingCrop(null);
    } finally {
      setIsDeleting(false);
    }
  }

  const hasActiveFilters =
    search.trim().length > 0 ||
    season !== "ALL" ||
    dateFrom.length > 0 ||
    dateTo.length > 0;

  return (
    <div className="space-y-6">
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
              Saved Crop Profiles ({data.total})
            </h2>
            <p className="text-xs text-muted-text">
              Manage harvest batches, quantities in quintals, and seasons.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-forest whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Crop Profile</span>
          </button>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <label htmlFor="crop-search" className="sr-only">
              Search crops
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <input
                id="crop-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search crop, variety, or notes..."
                className="min-h-11 w-full rounded-xl border border-border-subtle bg-background py-2 pr-3 pl-9 text-sm text-charcoal placeholder:text-muted-text/70"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="crop-season-filter" className="sr-only">
              Filter by season
            </label>
            <select
              id="crop-season-filter"
              value={season}
              onChange={(e) => {
                const next = e.target.value;
                setSeason(next);
                setPage(1);
                void fetchCrops({
                  searchVal: search,
                  seasonVal: next,
                  fromVal: dateFrom,
                  toVal: dateTo,
                  pageVal: 1,
                });
              }}
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            >
              <option value="ALL">All Seasons</option>
              {PRODUCTION_SEASONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="crop-date-from" className="sr-only">
              Created from date
            </label>
            <input
              id="crop-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Created from date"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="crop-date-to" className="sr-only">
              Created to date
            </label>
            <input
              id="crop-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Created to date"
              className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-charcoal"
            />
          </div>

          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border-subtle bg-muted-surface px-3 py-2 text-sm font-semibold text-forest hover:bg-border-subtle/50 whitespace-nowrap"
            >
              Apply
            </button>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-muted-text hover:text-charcoal whitespace-nowrap"
              >
                Reset
              </button>
            ) : null}
          </div>
        </form>
      </section>

      {/* Error State */}
      {loadError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      ) : null}

      {/* Loading Skeleton */}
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
        /* Empty State */
        <section className="rounded-xl border border-border-subtle bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted-surface text-primary">
            <Sprout className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-charcoal">
            {hasActiveFilters
              ? "No matching crop profiles found"
              : "No crop profiles added yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-text">
            {hasActiveFilters
              ? "Try clearing your search or season filters to view all saved crops."
              : "Add your first harvest batch with its quantity in quintals and production season to begin recording buyer offers."}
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
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Your First Crop</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        /* Populated Table + Mobile Cards */
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-muted-surface/60 text-xs font-semibold text-muted-text">
                  <th className="px-4 py-3">Crop &amp; Variety</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3">Season</th>
                  <th className="px-4 py-3">Harvest Date</th>
                  <th className="px-4 py-3 text-right">Offers</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.items.map((crop) => (
                  <tr
                    key={crop.id}
                    className="transition-colors hover:bg-muted-surface/35"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-charcoal">
                        {crop.cropName}
                      </p>
                      <p className="text-xs text-muted-text">
                        {crop.variety ? crop.variety : "Standard variety"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-charcoal tabular-nums">
                      {formatQuintals(crop.quantityQuintals)}
                    </td>
                    <td className="px-4 py-3.5 text-charcoal">
                      {crop.productionSeason}
                    </td>
                    <td className="px-4 py-3.5 text-muted-text tabular-nums">
                      {formatDateShort(crop.harvestDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-charcoal tabular-nums">
                      {crop.offerCount}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingCrop(crop)}
                          aria-label={`View ${crop.cropName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-charcoal"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(crop)}
                          aria-label={`Edit ${crop.cropName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-text hover:bg-muted-surface hover:text-forest"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCrop(crop)}
                          aria-label={`Delete ${crop.cropName}`}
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

          {/* Mobile Card List */}
          <div className="divide-y divide-border-subtle md:hidden">
            {data.items.map((crop) => (
              <div key={crop.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-charcoal">
                      {crop.cropName}
                    </h3>
                    <p className="text-xs text-muted-text">
                      {crop.variety ?? "Standard variety"} · {crop.productionSeason}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-forest tabular-nums">
                    {formatQuintals(crop.quantityQuintals)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-text">
                  <span>Harvest: {formatDateShort(crop.harvestDate)}</span>
                  <span className="tabular-nums">{crop.offerCount} offers</span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setViewingCrop(crop)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 py-1.5 text-xs font-semibold text-charcoal"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(crop)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 py-1.5 text-xs font-semibold text-forest"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCrop(crop)}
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

      {/* Create / Edit Crop Modal */}
      {formModalMode ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crop-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h2 id="crop-modal-title" className="text-lg font-bold text-charcoal">
                {formModalMode === "edit"
                  ? "Edit Crop Profile"
                  : "Add Crop Profile"}
              </h2>
              <button
                type="button"
                onClick={requestCloseFormModal}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-muted-text hover:bg-muted-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveCrop} noValidate className="mt-4 space-y-4">
              {formError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="cropName"
                  className="block text-sm font-semibold text-charcoal"
                >
                  Crop name <span className="text-red-700">*</span>
                </label>
                <input
                  id="cropName"
                  type="text"
                  required
                  value={formState.cropName}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, cropName: e.target.value }))
                  }
                  placeholder="e.g. Wheat, Paddy, Maize"
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                />
                {fieldErrors.cropName ? (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.cropName}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="variety"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Variety (optional)
                  </label>
                  <input
                    id="variety"
                    type="text"
                    value={formState.variety}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, variety: e.target.value }))
                    }
                    placeholder="e.g. HD-2967, Swarna"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.variety ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.variety}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="quantityQuintals"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Quantity (quintals) <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="quantityQuintals"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formState.quantityQuintals}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        quantityQuintals: e.target.value,
                      }))
                    }
                    placeholder="e.g. 45"
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 font-mono text-sm text-charcoal tabular-nums"
                  />
                  {fieldErrors.quantityQuintals ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.quantityQuintals}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="productionSeason"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Production season <span className="text-red-700">*</span>
                  </label>
                  <select
                    id="productionSeason"
                    value={formState.productionSeason}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        productionSeason: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  >
                    {PRODUCTION_SEASONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.productionSeason ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.productionSeason}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="harvestDate"
                    className="block text-sm font-semibold text-charcoal"
                  >
                    Harvest date (optional)
                  </label>
                  <input
                    id="harvestDate"
                    type="date"
                    value={formState.harvestDate}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        harvestDate: e.target.value,
                      }))
                    }
                    className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                  />
                  {fieldErrors.harvestDate ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.harvestDate}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label
                  htmlFor="productionCostTotal"
                  className="block text-sm font-semibold text-charcoal"
                >
                  Total farm production cost in ₹ (optional)
                </label>
                <input
                  id="productionCostTotal"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formState.productionCostTotal}
                  onChange={(e) =>
                    setFormState((p) => ({
                      ...p,
                      productionCostTotal: e.target.value,
                    }))
                  }
                  placeholder="e.g. 28500 (seed, fertilizer, labor, irrigation)"
                  className="mt-1 min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 font-mono text-sm text-charcoal tabular-nums"
                />
                <p className="mt-1 text-xs text-muted-text">
                  Optional. When recorded, Smart Selling estimates farm profit
                  after subtracting production costs.
                </p>
                {fieldErrors.productionCostTotal ? (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.productionCostTotal}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="notes"
                  className="block text-sm font-semibold text-charcoal"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, notes: e.target.value }))
                  }
                  placeholder="Storage location, moisture notes, or batch details..."
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm text-charcoal"
                />
                {fieldErrors.notes ? (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.notes}
                  </p>
                ) : null}
              </div>

              {showDiscardConfirm ? (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
                >
                  <p className="font-semibold">
                    You have unsaved changes in this crop form.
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
                      {formModalMode === "edit" ? "Save Changes" : "Save Crop"}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* View Crop Detail Modal */}
      {viewingCrop ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-crop-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h2 id="view-crop-title" className="text-lg font-bold text-charcoal">
                {viewingCrop.cropName}
              </h2>
              <button
                type="button"
                onClick={() => setViewingCrop(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-muted-text hover:bg-muted-surface"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Variety</dt>
                <dd className="font-medium text-charcoal">
                  {viewingCrop.variety ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Quantity</dt>
                <dd className="font-mono font-semibold text-charcoal tabular-nums">
                  {formatQuintals(viewingCrop.quantityQuintals)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Production Season</dt>
                <dd className="font-medium text-charcoal">
                  {viewingCrop.productionSeason}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Harvest Date</dt>
                <dd className="font-medium text-charcoal tabular-nums">
                  {formatDateShort(viewingCrop.harvestDate)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Production Cost (Total)</dt>
                <dd className="font-mono font-semibold text-charcoal tabular-nums">
                  {viewingCrop.productionCostTotal !== null
                    ? formatINR(viewingCrop.productionCostTotal)
                    : "Not recorded"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-text">Recorded Market Offers</dt>
                <dd className="font-mono font-semibold text-charcoal tabular-nums">
                  {viewingCrop.offerCount}
                </dd>
              </div>
              {viewingCrop.notes ? (
                <div className="border-t border-border-subtle pt-3">
                  <dt className="text-xs font-semibold text-muted-text">Notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-charcoal">
                    {viewingCrop.notes}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <Link
                href={`/dashboard/offers?cropProfileId=${viewingCrop.id}`}
                className="text-sm font-semibold text-primary hover:underline"
              >
                View Market Offers
              </Link>
              <button
                type="button"
                onClick={() => setViewingCrop(null)}
                className="inline-flex min-h-10 items-center rounded-xl border border-border-subtle px-4 text-sm font-semibold text-charcoal hover:bg-muted-surface"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deletingCrop ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-crop-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl">
            <h2 id="delete-crop-title" className="text-lg font-bold text-charcoal">
              Delete Crop Profile?
            </h2>
            <p className="mt-2 text-sm text-muted-text">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-charcoal">
                {deletingCrop.cropName}
              </span>{" "}
              ({formatQuintals(deletingCrop.quantityQuintals)})? Any market offers
              and analyses linked to this crop profile will also be removed.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingCrop(null)}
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
                  <span>Delete Crop</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
