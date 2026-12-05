import type { CropProfileDto } from "@/server/services/crop.service";
import type { MarketOfferDto } from "@/server/services/offer.service";
import type { SavedSellingAnalysisDetailDto } from "@/server/services/selling-analysis.service";
import {
  enqueueSyncOperation,
  listSyncQueue,
  removeSyncQueueItem,
  saveUserSnapshotToIndexedDb,
  updateSyncQueueItem,
  upsertCachedAnalysis,
  upsertCachedCrop,
  upsertCachedOffer,
  type OfflineEntityType,
  type SyncQueueItem,
} from "@/lib/offline/indexeddb";

export interface SyncRunSummary {
  processed: number;
  synced: number;
  conflicts: number;
  failed: number;
  remainingQueue: SyncQueueItem[];
}

export interface OfflineBootstrapPayload {
  userId: string;
  crops: CropProfileDto[];
  offers: MarketOfferDto[];
  analyses: SavedSellingAnalysisDetailDto[];
  syncedAt: string;
}

function generateId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function createPendingSyncOperation(
  params: {
    userId: string;
    entityType: OfflineEntityType;
    action: "CREATE" | "UPDATE";
    entityId?: string;
    expectedUpdatedAt?: string;
    payload: Record<string, unknown>;
    clientSyncId?: string;
  },
  customIdb?: IDBFactory,
): Promise<SyncQueueItem> {
  const now = new Date().toISOString();
  const item: SyncQueueItem = {
    id: generateId("syncq"),
    userId: params.userId,
    entityType: params.entityType,
    action: params.action,
    entityId: params.entityId,
    clientSyncId: params.clientSyncId ?? generateId("cid"),
    expectedUpdatedAt: params.expectedUpdatedAt,
    payload: params.payload,
    status: "PENDING",
    attempts: 0,
    errorMessage: null,
    serverRecord: null,
    createdAt: now,
    updatedAt: now,
  };

  await enqueueSyncOperation(item, customIdb);
  return item;
}

export async function bootstrapOfflineSnapshot(
  userId: string,
  options: {
    fetchImpl?: typeof fetch;
    idbFactory?: IDBFactory;
  } = {},
): Promise<OfflineBootstrapPayload | null> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (!fetchFn) return null;

  const res = await fetchFn("/api/offline/bootstrap", {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) return null;

  const data = (await res.json()) as OfflineBootstrapPayload;
  if (data.userId !== userId) {
    return null;
  }

  await saveUserSnapshotToIndexedDb(
    {
      userId,
      crops: data.crops,
      offers: data.offers,
      analyses: data.analyses,
      syncedAt: data.syncedAt,
    },
    options.idbFactory,
  );

  return data;
}

async function dispatchSyncItem(
  item: SyncQueueItem,
  fetchFn: typeof fetch,
): Promise<{
  outcome: "SYNCED" | "CONFLICT" | "FAILED";
  errorMessage?: string;
  serverRecord?: Record<string, unknown>;
  syncedEntity?: unknown;
}> {
  let url = "";
  let method: "POST" | "PATCH" = "POST";
  let body: Record<string, unknown> = { ...item.payload };

  if (item.entityType === "CROP") {
    if (item.action === "CREATE") {
      url = "/api/crops";
      method = "POST";
      body = { ...body, clientSyncId: item.clientSyncId };
    } else {
      url = `/api/crops/${item.entityId}`;
      method = "PATCH";
      if (item.expectedUpdatedAt) {
        body = { ...body, expectedUpdatedAt: item.expectedUpdatedAt };
      }
    }
  } else if (item.entityType === "OFFER") {
    if (item.action === "CREATE") {
      url = "/api/offers";
      method = "POST";
      body = { ...body, clientSyncId: item.clientSyncId };
    } else {
      url = `/api/offers/${item.entityId}`;
      method = "PATCH";
      if (item.expectedUpdatedAt) {
        body = { ...body, expectedUpdatedAt: item.expectedUpdatedAt };
      }
    }
  } else {
    url = "/api/selling/analyses";
    method = "POST";
    body = { ...body, clientSyncId: item.clientSyncId };
  }

  try {
    const res = await fetchFn(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      serverRecord?: Record<string, unknown>;
      crop?: CropProfileDto;
      offer?: MarketOfferDto;
      analysis?: SavedSellingAnalysisDetailDto;
    };

    if (res.status === 409 || json.code === "SYNC_CONFLICT") {
      return {
        outcome: "CONFLICT",
        errorMessage:
          json.error ??
          "A newer version exists on the server. Review and resolve this conflict.",
        serverRecord: json.serverRecord,
      };
    }

    if (!res.ok) {
      return {
        outcome: "FAILED",
        errorMessage: json.error ?? `Sync failed with HTTP ${res.status}.`,
      };
    }

    return {
      outcome: "SYNCED",
      syncedEntity: json.crop ?? json.offer ?? json.analysis,
    };
  } catch {
    return {
      outcome: "FAILED",
      errorMessage: "Network unreachable while synchronizing record.",
    };
  }
}

export async function syncPendingQueue(
  userId: string,
  options: {
    fetchImpl?: typeof fetch;
    idbFactory?: IDBFactory;
  } = {},
): Promise<SyncRunSummary> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const idb = options.idbFactory;
  const queue = await listSyncQueue(userId, idb);
  const targets = queue.filter(
    (item) => item.status === "PENDING" || item.status === "FAILED",
  );

  let synced = 0;
  let conflicts = 0;
  let failed = 0;

  for (const item of targets) {
    const syncingItem: SyncQueueItem = {
      ...item,
      status: "SYNCING",
      attempts: item.attempts + 1,
      updatedAt: new Date().toISOString(),
    };
    await updateSyncQueueItem(syncingItem, idb);

    const result = await dispatchSyncItem(syncingItem, fetchFn);
    if (result.outcome === "SYNCED") {
      synced += 1;
      if (result.syncedEntity) {
        if (item.entityType === "CROP") {
          await upsertCachedCrop(
            userId,
            result.syncedEntity as CropProfileDto,
            idb,
          );
        } else if (item.entityType === "OFFER") {
          await upsertCachedOffer(
            userId,
            result.syncedEntity as MarketOfferDto,
            idb,
          );
        } else {
          await upsertCachedAnalysis(
            userId,
            result.syncedEntity as SavedSellingAnalysisDetailDto,
            idb,
          );
        }
      }
      await updateSyncQueueItem(
        {
          ...syncingItem,
          status: "SYNCED",
          errorMessage: null,
          updatedAt: new Date().toISOString(),
        },
        idb,
      );
    } else if (result.outcome === "CONFLICT") {
      conflicts += 1;
      await updateSyncQueueItem(
        {
          ...syncingItem,
          status: "CONFLICT",
          errorMessage: result.errorMessage ?? "Synchronization conflict.",
          serverRecord: result.serverRecord ?? null,
          updatedAt: new Date().toISOString(),
        },
        idb,
      );
    } else {
      failed += 1;
      await updateSyncQueueItem(
        {
          ...syncingItem,
          status: "FAILED",
          errorMessage: result.errorMessage ?? "Synchronization failed.",
          updatedAt: new Date().toISOString(),
        },
        idb,
      );
    }
  }

  const remainingQueue = await listSyncQueue(userId, idb);
  return {
    processed: targets.length,
    synced,
    conflicts,
    failed,
    remainingQueue,
  };
}

export async function resolveSyncConflict(
  params: {
    userId: string;
    itemId: string;
    resolution: "KEEP_SERVER" | "OVERWRITE_SERVER";
  },
  options: {
    fetchImpl?: typeof fetch;
    idbFactory?: IDBFactory;
  } = {},
): Promise<{ ok: boolean; error?: string }> {
  const idb = options.idbFactory;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const queue = await listSyncQueue(params.userId, idb);
  const item = queue.find((q) => q.id === params.itemId);
  if (!item) {
    return { ok: false, error: "Conflict record not found." };
  }

  if (params.resolution === "KEEP_SERVER") {
    if (item.serverRecord) {
      if (item.entityType === "CROP") {
        await upsertCachedCrop(
          params.userId,
          item.serverRecord as unknown as CropProfileDto,
          idb,
        );
      } else if (item.entityType === "OFFER") {
        await upsertCachedOffer(
          params.userId,
          item.serverRecord as unknown as MarketOfferDto,
          idb,
        );
      }
    }
    await removeSyncQueueItem(params.userId, item.id, idb);
    return { ok: true };
  }

  // OVERWRITE_SERVER: explicitly rebase expectedUpdatedAt onto serverRecord.updatedAt
  const serverUpdatedAt =
    typeof item.serverRecord?.updatedAt === "string"
      ? item.serverRecord.updatedAt
      : undefined;

  const updatedItem: SyncQueueItem = {
    ...item,
    status: "PENDING",
    expectedUpdatedAt: serverUpdatedAt,
    errorMessage: null,
    updatedAt: new Date().toISOString(),
  };
  await updateSyncQueueItem(updatedItem, idb);

  const summary = await syncPendingQueue(params.userId, {
    fetchImpl: fetchFn,
    idbFactory: idb,
  });
  if (summary.conflicts > 0 || summary.failed > 0) {
    return {
      ok: false,
      error: "Unable to resolve conflict automatically. Please try again.",
    };
  }
  return { ok: true };
}
