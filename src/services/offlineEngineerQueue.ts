/**
 * Offline IndexedDB Action Queue for Mobile-First Engineer Execution.
 * Stores offline job transitions, barcode scans, fault submissions, and photos
 * cleanly in IndexedDB (with localStorage fallback in non-IDB environments) and
 * exposes a live pending count for the "Pending Sync" badge.
 */

export type EngineerOfflineActionType =
  | 'start_job'
  | 'pause_job'
  | 'resume_job'
  | 'complete_job'
  | 'claim_job'
  | 'log_fault'
  | 'consume_barcode'
  | 'attach_photo';

export interface EngineerOfflineQueuedAction {
  id: string;
  tenantId: string;
  type: EngineerOfflineActionType;
  jobId?: string;
  payload: Record<string, unknown>;
  createdAt: string;
  actorName: string;
}

const IDB_NAME = 'estates_cafm_engineer_offline_v1';
const IDB_STORE = 'pending_actions';
const FALLBACK_STORAGE_KEY = 'estates_cafm_engineer_offline_queue_v1';

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && typeof indexedDB.open === 'function';
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB offline queue'));
  });
}

function loadFallbackQueue(): EngineerOfflineQueuedAction[] {
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFallbackQueue(items: EngineerOfflineQueuedAction[]): void {
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function listPendingEngineerActions(
  tenantId?: string
): Promise<EngineerOfflineQueuedAction[]> {
  if (!isIndexedDbAvailable()) {
    const all = loadFallbackQueue();
    return tenantId ? all.filter((i) => i.tenantId === tenantId) : all;
  }

  try {
    const db = await openQueueDb();
    return await new Promise<EngineerOfflineQueuedAction[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as EngineerOfflineQueuedAction[];
        const sorted = items
          .filter((i) => !tenantId || i.tenantId === tenantId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(sorted);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    const all = loadFallbackQueue();
    return tenantId ? all.filter((i) => i.tenantId === tenantId) : all;
  }
}

export async function enqueueEngineerOfflineAction(
  action: Omit<EngineerOfflineQueuedAction, 'id' | 'createdAt'>
): Promise<EngineerOfflineQueuedAction> {
  const record: EngineerOfflineQueuedAction = {
    ...action,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  if (!isIndexedDbAvailable()) {
    const current = loadFallbackQueue();
    current.push(record);
    saveFallbackQueue(current);
    return record;
  }

  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return record;
  } catch {
    const current = loadFallbackQueue();
    current.push(record);
    saveFallbackQueue(current);
    return record;
  }
}

export async function removeEngineerOfflineAction(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    saveFallbackQueue(loadFallbackQueue().filter((i) => i.id !== id));
    return;
  }

  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    saveFallbackQueue(loadFallbackQueue().filter((i) => i.id !== id));
  }
}

export async function flushEngineerOfflineQueue(
  tenantId: string,
  executor: (action: EngineerOfflineQueuedAction) => Promise<void>
): Promise<{ syncedCount: number; remainingCount: number }> {
  const pending = await listPendingEngineerActions(tenantId);
  let syncedCount = 0;

  for (const action of pending) {
    try {
      await executor(action);
      await removeEngineerOfflineAction(action.id);
      syncedCount += 1;
    } catch {
      // Stop on first sync failure (e.g. still offline) and preserve FIFO order
      break;
    }
  }

  const remaining = await listPendingEngineerActions(tenantId);
  return { syncedCount, remainingCount: remaining.length };
}
