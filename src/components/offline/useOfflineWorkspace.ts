"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CropProfileDto } from "@/server/services/crop.service";
import type { MarketOfferDto } from "@/server/services/offer.service";
import type { SavedSellingAnalysisDetailDto } from "@/server/services/selling-analysis.service";
import {
  deleteOfflineDraft,
  listOfflineDrafts,
  listSyncQueue,
  loadUserSnapshotFromIndexedDb,
  saveOfflineDraft,
  type OfflineDraft,
  type OfflineEntityType,
  type SyncQueueItem,
} from "@/lib/offline/indexeddb";
import {
  bootstrapOfflineSnapshot,
  createPendingSyncOperation,
  resolveSyncConflict,
  syncPendingQueue,
} from "@/lib/offline/sync-engine";
import { useOfflineStatus } from "@/components/offline/useOfflineStatus";

export interface OfflineWorkspaceState {
  isOnline: boolean;
  isHydrated: boolean;
  crops: CropProfileDto[];
  offers: MarketOfferDto[];
  analyses: SavedSellingAnalysisDetailDto[];
  drafts: OfflineDraft[];
  syncQueue: SyncQueueItem[];
  lastSyncedAt: string | null;
  isSyncing: boolean;
  syncMessage: string | null;
  syncError: string | null;
  pendingCount: number;
  conflictCount: number;
  failedCount: number;
  syncNow: () => Promise<void>;
  refreshOfflineCache: () => Promise<void>;
  saveDraft: (params: {
    id?: string;
    draftType: OfflineDraft["draftType"];
    title: string;
    payload: Record<string, unknown>;
  }) => Promise<OfflineDraft | null>;
  removeDraft: (draftId: string) => Promise<void>;
  queueMutation: (params: {
    entityType: OfflineEntityType;
    action: "CREATE" | "UPDATE";
    entityId?: string;
    expectedUpdatedAt?: string;
    payload: Record<string, unknown>;
    clientSyncId?: string;
  }) => Promise<SyncQueueItem | null>;
  resolveConflictItem: (
    itemId: string,
    resolution: "KEEP_SERVER" | "OVERWRITE_SERVER",
  ) => Promise<boolean>;
}

export const OfflineWorkspaceContext =
  createContext<OfflineWorkspaceState | null>(null);

export function useStandaloneOfflineWorkspace(
  userId?: string,
): OfflineWorkspaceState {
  const isOnline = useOfflineStatus();
  const [isHydrated, setIsHydrated] = useState(false);
  const [crops, setCrops] = useState<CropProfileDto[]>([]);
  const [offers, setOffers] = useState<MarketOfferDto[]>([]);
  const [analyses, setAnalyses] = useState<SavedSellingAnalysisDetailDto[]>([]);
  const [drafts, setDrafts] = useState<OfflineDraft[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const loadFromIdb = useCallback(async () => {
    if (!userId || typeof window === "undefined") return;
    try {
      const [snapshot, localDrafts, queue] = await Promise.all([
        loadUserSnapshotFromIndexedDb(userId),
        listOfflineDrafts(userId),
        listSyncQueue(userId),
      ]);
      setCrops(snapshot.crops);
      setOffers(snapshot.offers);
      setAnalyses(snapshot.analyses);
      setLastSyncedAt(snapshot.lastSyncedAt);
      setDrafts(localDrafts);
      setSyncQueue(queue);
      setIsHydrated(true);
    } catch {
      setIsHydrated(true);
    }
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!userId || typeof window === "undefined") return;
    if (!navigator.onLine) {
      setSyncError(
        "You are offline. Changes remain queued locally until connection is restored.",
      );
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    setSyncMessage(null);

    try {
      const summary = await syncPendingQueue(userId);
      await bootstrapOfflineSnapshot(userId);
      await loadFromIdb();

      if (summary.conflicts > 0) {
        setSyncError(
          `${summary.conflicts} conflict(s) detected. Review and choose Server or Local version below.`,
        );
      } else if (summary.failed > 0) {
        setSyncError(
          `${summary.failed} queued item(s) could not sync yet. You can retry manually.`,
        );
      } else if (summary.synced > 0) {
        setSyncMessage(`Synced ${summary.synced} offline record(s) to your account.`);
      } else {
        setSyncMessage("Offline snapshot refreshed.");
      }
    } catch {
      setSyncError("Unable to synchronize offline records right now.");
    } finally {
      setIsSyncing(false);
    }
  }, [loadFromIdb, userId]);

  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    let cancelled = false;

    async function init() {
      await loadFromIdb();
      if (cancelled || !userId) return;
      if (navigator.onLine) {
        try {
          const queue = await listSyncQueue(userId);
          const hasPending = queue.some(
            (q) => q.status === "PENDING" || q.status === "FAILED",
          );
          if (hasPending) {
            await syncPendingQueue(userId);
          }
          await bootstrapOfflineSnapshot(userId);
          if (!cancelled) {
            await loadFromIdb();
          }
        } catch {
          // Offline bootstrap is best-effort; cached IndexedDB data remains usable.
        }
      }
    }

    void init();

    function handleOnline() {
      void syncNow();
    }

    window.addEventListener("online", handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
    };
  }, [loadFromIdb, syncNow, userId]);

  const saveDraft = useCallback(
    async (params: {
      id?: string;
      draftType: OfflineDraft["draftType"];
      title: string;
      payload: Record<string, unknown>;
    }) => {
      if (!userId) return null;
      const draft: OfflineDraft = {
        id:
          params.id ??
          (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? `draft-${crypto.randomUUID()}`
            : `draft-${Date.now()}`),
        userId,
        draftType: params.draftType,
        title: params.title,
        payload: params.payload,
        updatedAt: new Date().toISOString(),
      };
      await saveOfflineDraft(draft);
      await loadFromIdb();
      return draft;
    },
    [loadFromIdb, userId],
  );

  const removeDraft = useCallback(
    async (draftId: string) => {
      if (!userId) return;
      await deleteOfflineDraft(userId, draftId);
      await loadFromIdb();
    },
    [loadFromIdb, userId],
  );

  const queueMutation = useCallback(
    async (params: {
      entityType: OfflineEntityType;
      action: "CREATE" | "UPDATE";
      entityId?: string;
      expectedUpdatedAt?: string;
      payload: Record<string, unknown>;
      clientSyncId?: string;
    }) => {
      if (!userId) return null;
      const queued = await createPendingSyncOperation({
        userId,
        ...params,
      });
      await loadFromIdb();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        void syncNow();
      } else {
        setSyncMessage(
          "Saved locally in offline sync queue. Will sync when online.",
        );
      }
      return queued;
    },
    [loadFromIdb, syncNow, userId],
  );

  const resolveConflictItem = useCallback(
    async (
      itemId: string,
      resolution: "KEEP_SERVER" | "OVERWRITE_SERVER",
    ) => {
      if (!userId) return false;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const res = await resolveSyncConflict({
          userId,
          itemId,
          resolution,
        });
        if (navigator.onLine) {
          await bootstrapOfflineSnapshot(userId);
        }
        await loadFromIdb();
        if (!res.ok) {
          setSyncError(res.error ?? "Unable to resolve conflict.");
          return false;
        }
        setSyncMessage(
          resolution === "KEEP_SERVER"
            ? "Conflict resolved: kept latest server record."
            : "Conflict resolved: updated server with your local draft.",
        );
        return true;
      } finally {
        setIsSyncing(false);
      }
    },
    [loadFromIdb, userId],
  );

  const pendingCount = useMemo(
    () =>
      syncQueue.filter(
        (item) => item.status === "PENDING" || item.status === "SYNCING",
      ).length,
    [syncQueue],
  );
  const conflictCount = useMemo(
    () => syncQueue.filter((item) => item.status === "CONFLICT").length,
    [syncQueue],
  );
  const failedCount = useMemo(
    () => syncQueue.filter((item) => item.status === "FAILED").length,
    [syncQueue],
  );

  return {
    isOnline,
    isHydrated,
    crops,
    offers,
    analyses,
    drafts,
    syncQueue,
    lastSyncedAt,
    isSyncing,
    syncMessage,
    syncError,
    pendingCount,
    conflictCount,
    failedCount,
    syncNow,
    refreshOfflineCache: loadFromIdb,
    saveDraft,
    removeDraft,
    queueMutation,
    resolveConflictItem,
  };
}

export function useOfflineWorkspace(userId?: string): OfflineWorkspaceState {
  const ctx = useContext(OfflineWorkspaceContext);
  const standalone = useStandaloneOfflineWorkspace(ctx ? undefined : userId);
  return ctx ?? standalone;
}
