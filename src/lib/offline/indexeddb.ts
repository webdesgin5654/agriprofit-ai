import type { CropProfileDto } from "@/server/services/crop.service";
import type { MarketOfferDto } from "@/server/services/offer.service";
import type { SavedSellingAnalysisDetailDto } from "@/server/services/selling-analysis.service";

export const PRIVATE_IDB_NAME = "agriprofit-private";
export const PRIVATE_IDB_VERSION = 1;

export type OfflineEntityType = "CROP" | "OFFER" | "ANALYSIS";
export type SyncItemStatus =
  | "PENDING"
  | "SYNCING"
  | "SYNCED"
  | "CONFLICT"
  | "FAILED";

export interface CachedCropRecord extends CropProfileDto {
  userId: string;
}

export interface CachedOfferRecord extends MarketOfferDto {
  userId: string;
}

export interface CachedAnalysisRecord extends SavedSellingAnalysisDetailDto {
  userId: string;
}

export interface OfflineDraft {
  id: string;
  userId: string;
  draftType: "CROP" | "OFFER" | "SELLING_CALCULATION" | "ADVISOR_NOTE";
  title: string;
  payload: Record<string, unknown>;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  userId: string;
  entityType: OfflineEntityType;
  action: "CREATE" | "UPDATE";
  entityId?: string;
  clientSyncId: string;
  expectedUpdatedAt?: string;
  payload: Record<string, unknown>;
  status: SyncItemStatus;
  attempts: number;
  errorMessage: string | null;
  serverRecord: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

interface SyncMetaRecord {
  key: string;
  userId: string;
  lastSyncedAt: string;
}

const STORE_CROPS = "crops";
const STORE_OFFERS = "offers";
const STORE_ANALYSES = "analyses";
const STORE_DRAFTS = "drafts";
const STORE_SYNC_QUEUE = "syncQueue";
const STORE_META = "meta";

function resolveIdbFactory(custom?: IDBFactory): IDBFactory {
  const factory = custom ?? globalThis.indexedDB;
  if (!factory) {
    throw new Error("IndexedDB is not available in this environment.");
  }
  return factory;
}

function openPrivateDatabase(customIdb?: IDBFactory): Promise<IDBDatabase> {
  const factory = resolveIdbFactory(customIdb);

  return new Promise((resolve, reject) => {
    const request = factory.open(PRIVATE_IDB_NAME, PRIVATE_IDB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const stores = [
        STORE_CROPS,
        STORE_OFFERS,
        STORE_ANALYSES,
        STORE_DRAFTS,
        STORE_SYNC_QUEUE,
      ];
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: "id" });
          store.createIndex("byUserId", "userId", { unique: false });
        }
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Unable to open private IndexedDB."));
  });
}

function idbRequestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB operation failed."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

async function getRecordsByUser<T extends { userId: string }>(
  db: IDBDatabase,
  storeName: string,
  userId: string,
): Promise<T[]> {
  const tx = db.transaction(storeName, "readonly");
  const store = tx.objectStore(storeName);
  const index = store.index("byUserId");
  const items = await idbRequestToPromise(index.getAll(userId));
  return (items as T[]).filter((item) => item.userId === userId);
}

async function deleteUserRecordsInStore(
  store: IDBObjectStore,
  userId: string,
): Promise<void> {
  const index = store.index("byUserId");
  const keys = await idbRequestToPromise(index.getAllKeys(userId));
  for (const key of keys) {
    store.delete(key);
  }
}

export async function saveUserSnapshotToIndexedDb(
  params: {
    userId: string;
    crops: CropProfileDto[];
    offers: MarketOfferDto[];
    analyses: SavedSellingAnalysisDetailDto[];
    syncedAt: string;
  },
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(
      [STORE_CROPS, STORE_OFFERS, STORE_ANALYSES, STORE_META],
      "readwrite",
    );

    const cropsStore = tx.objectStore(STORE_CROPS);
    const offersStore = tx.objectStore(STORE_OFFERS);
    const analysesStore = tx.objectStore(STORE_ANALYSES);
    const metaStore = tx.objectStore(STORE_META);

    await Promise.all([
      deleteUserRecordsInStore(cropsStore, params.userId),
      deleteUserRecordsInStore(offersStore, params.userId),
      deleteUserRecordsInStore(analysesStore, params.userId),
    ]);

    for (const crop of params.crops) {
      cropsStore.put({ ...crop, userId: params.userId } satisfies CachedCropRecord);
    }
    for (const offer of params.offers) {
      offersStore.put({
        ...offer,
        userId: params.userId,
      } satisfies CachedOfferRecord);
    }
    for (const analysis of params.analyses) {
      analysesStore.put({
        ...analysis,
        userId: params.userId,
      } satisfies CachedAnalysisRecord);
    }

    metaStore.put({
      key: `sync:${params.userId}`,
      userId: params.userId,
      lastSyncedAt: params.syncedAt,
    } satisfies SyncMetaRecord);

    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function loadUserSnapshotFromIndexedDb(
  userId: string,
  customIdb?: IDBFactory,
): Promise<{
  crops: CropProfileDto[];
  offers: MarketOfferDto[];
  analyses: SavedSellingAnalysisDetailDto[];
  lastSyncedAt: string | null;
}> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const [crops, offers, analyses] = await Promise.all([
      getRecordsByUser<CachedCropRecord>(db, STORE_CROPS, userId),
      getRecordsByUser<CachedOfferRecord>(db, STORE_OFFERS, userId),
      getRecordsByUser<CachedAnalysisRecord>(db, STORE_ANALYSES, userId),
    ]);

    const tx = db.transaction(STORE_META, "readonly");
    const meta = (await idbRequestToPromise(
      tx.objectStore(STORE_META).get(`sync:${userId}`),
    )) as SyncMetaRecord | undefined;

    return {
      crops,
      offers,
      analyses: analyses.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      lastSyncedAt: meta?.lastSyncedAt ?? null,
    };
  } finally {
    db.close();
  }
}

export async function upsertCachedCrop(
  userId: string,
  crop: CropProfileDto,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_CROPS, "readwrite");
    tx.objectStore(STORE_CROPS).put({ ...crop, userId });
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function upsertCachedOffer(
  userId: string,
  offer: MarketOfferDto,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_OFFERS, "readwrite");
    tx.objectStore(STORE_OFFERS).put({ ...offer, userId });
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function upsertCachedAnalysis(
  userId: string,
  analysis: SavedSellingAnalysisDetailDto,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_ANALYSES, "readwrite");
    tx.objectStore(STORE_ANALYSES).put({ ...analysis, userId });
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function saveOfflineDraft(
  draft: OfflineDraft,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_DRAFTS, "readwrite");
    tx.objectStore(STORE_DRAFTS).put(draft);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function listOfflineDrafts(
  userId: string,
  customIdb?: IDBFactory,
): Promise<OfflineDraft[]> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const drafts = await getRecordsByUser<OfflineDraft>(
      db,
      STORE_DRAFTS,
      userId,
    );
    return drafts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    db.close();
  }
}

export async function deleteOfflineDraft(
  userId: string,
  draftId: string,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_DRAFTS, "readwrite");
    const store = tx.objectStore(STORE_DRAFTS);
    const existing = (await idbRequestToPromise(store.get(draftId))) as
      | OfflineDraft
      | undefined;
    if (existing && existing.userId === userId) {
      store.delete(draftId);
    }
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function enqueueSyncOperation(
  item: SyncQueueItem,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
    tx.objectStore(STORE_SYNC_QUEUE).put(item);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function listSyncQueue(
  userId: string,
  customIdb?: IDBFactory,
): Promise<SyncQueueItem[]> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const items = await getRecordsByUser<SyncQueueItem>(
      db,
      STORE_SYNC_QUEUE,
      userId,
    );
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } finally {
    db.close();
  }
}

export async function updateSyncQueueItem(
  item: SyncQueueItem,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
    tx.objectStore(STORE_SYNC_QUEUE).put(item);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function removeSyncQueueItem(
  userId: string,
  itemId: string,
  customIdb?: IDBFactory,
): Promise<void> {
  const db = await openPrivateDatabase(customIdb);
  try {
    const tx = db.transaction(STORE_SYNC_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_SYNC_QUEUE);
    const existing = (await idbRequestToPromise(store.get(itemId))) as
      | SyncQueueItem
      | undefined;
    if (existing && existing.userId === userId) {
      store.delete(itemId);
    }
    await txDone(tx);
  } finally {
    db.close();
  }
}

/**
 * Clears all private cached data, drafts, and pending queues from IndexedDB.
 * Called on logout to prevent shared-device leakage.
 */
export async function clearPrivateIndexedDb(
  customIdb?: IDBFactory,
): Promise<void> {
  const factory = customIdb ?? globalThis.indexedDB;
  if (!factory) return;

  try {
    const db = await openPrivateDatabase(factory);
    try {
      const tx = db.transaction(
        [
          STORE_CROPS,
          STORE_OFFERS,
          STORE_ANALYSES,
          STORE_DRAFTS,
          STORE_SYNC_QUEUE,
          STORE_META,
        ],
        "readwrite",
      );
      tx.objectStore(STORE_CROPS).clear();
      tx.objectStore(STORE_OFFERS).clear();
      tx.objectStore(STORE_ANALYSES).clear();
      tx.objectStore(STORE_DRAFTS).clear();
      tx.objectStore(STORE_SYNC_QUEUE).clear();
      tx.objectStore(STORE_META).clear();
      await txDone(tx);
    } finally {
      db.close();
    }
  } catch {
    // Fallback to deleting the database directly
  }

  await new Promise<void>((resolve) => {
    const req = factory.deleteDatabase(PRIVATE_IDB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}
