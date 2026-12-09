import { AssetItem, BackupType, ContractorSupplier, DatabaseSnapshot, PpmScheduleItem, SessionChangeLogEntry, SnapshotTarget } from '../types';
import { calculateSummaryStats, sanitizeDocId } from './storage';
import { extractPpmScheduleItems } from '../firebase';

const SNAPSHOTS_STORAGE_KEY = 'goodenough_db_snapshots_v1';
const LAST_AUTO_SNAPSHOT_KEY = 'goodenough_last_auto_snapshot_date_v1';
const AUTO_SNAPSHOT_ENABLED_KEY = 'goodenough_auto_snapshot_enabled_v1';
export const AUTO_PURGE_ENABLED_KEY = 'goodenough_auto_purge_snapshots_enabled_v1';
export const AUTO_PURGE_RETENTION_LIMIT = 7;
const MAX_STORED_SNAPSHOTS = 20;

const IDB_DB_NAME = 'goodenough_snapshots_idb_v1';
const IDB_STORE_NAME = 'snapshots';

// Purge any legacy large snapshot payloads from localStorage to free browser storage quota
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(SNAPSHOTS_STORAGE_KEY);
  }
} catch {
  // ignore
}

// In-memory fallback cache
let inMemorySnapshots: DatabaseSnapshot[] = [];

/**
 * Opens or initializes the browser IndexedDB object store for full database snapshots.
 */
function openSnapshotDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }
    const request = window.indexedDB.open(IDB_DB_NAME, 1);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error || new Error('Failed to open snapshot IndexedDB'));
    };
  });
}

/**
 * Returns date formatted as YYYY-MM-DD using local time or specified Date.
 */
export function formatDateForFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats time as HHmmss (e.g. 143022)
 */
export function formatTimeForFileName(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');
  return `${hours}${mins}${secs}`;
}

/**
 * Generates the snapshot file name containing the current date and backup scope.
 * E.g., "goodenough_db_snapshot_2026-09-12.json"
 * or "goodenough_ppm_schedule_backup_2026-09-12.json"
 */
export function generateSnapshotFileName(
  date: Date = new Date(),
  includeTime = false,
  backupType: BackupType = 'all'
): string {
  const dateStr = formatDateForFileName(date);
  let prefix = 'goodenough_db_snapshot';
  if (backupType === 'ppm_schedule') {
    prefix = 'goodenough_ppm_schedule_backup';
  } else if (backupType === 'assets') {
    prefix = 'goodenough_asset_list_backup';
  } else if (backupType === 'contractors') {
    prefix = 'goodenough_contractors_backup';
  } else if (backupType === 'changelog') {
    prefix = 'goodenough_changelog_backup';
  }

  if (includeTime) {
    const timeStr = formatTimeForFileName(date);
    return `${prefix}_${dateStr}_${timeStr}.json`;
  }
  return `${prefix}_${dateStr}.json`;
}

/**
 * Creates a complete database snapshot payload object with separate backup type support.
 */
export function createDatabaseSnapshotPayload({
  assets,
  contractors,
  changeLogs = [],
  target = 'cloud_json',
  backupType = 'all',
  userEmail,
  autoTriggered = false,
  includeTimeInFileName = false,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  changeLogs?: SessionChangeLogEntry[];
  target?: SnapshotTarget;
  backupType?: BackupType;
  userEmail?: string | null;
  autoTriggered?: boolean;
  includeTimeInFileName?: boolean;
}): DatabaseSnapshot {
  const now = new Date();
  const dateStr = formatDateForFileName(now);
  const timeStr = formatTimeForFileName(now);
  const fileName = generateSnapshotFileName(now, includeTimeInFileName, backupType);
  const snapshotId = sanitizeDocId(
    `snapshot-${backupType}-${dateStr}-${timeStr}-${Math.random().toString(36).substring(2, 6)}`
  );

  const stats = calculateSummaryStats(assets);

  // Extract separate entities based on backupType
  let payloadAssets: AssetItem[] = [];
  let payloadContractors: ContractorSupplier[] = [];
  let payloadPpmItems: PpmScheduleItem[] = [];
  let payloadChangeLogs: SessionChangeLogEntry[] = [];

  if (backupType === 'ppm_schedule') {
    payloadPpmItems = extractPpmScheduleItems(assets);
  } else if (backupType === 'assets') {
    payloadAssets = assets;
  } else if (backupType === 'contractors') {
    payloadContractors = contractors;
  } else if (backupType === 'changelog') {
    payloadChangeLogs = changeLogs;
  } else {
    // 'all'
    payloadAssets = assets;
    payloadContractors = contractors;
    payloadPpmItems = extractPpmScheduleItems(assets);
    payloadChangeLogs = changeLogs;
  }

  const snapshot: DatabaseSnapshot = {
    id: snapshotId,
    fileName,
    snapshotDate: dateStr,
    createdAt: now.toISOString(),
    version: '2.0.0',
    organization: 'Goodenough College London (Estates & Facilities)',
    backupType,
    assetsCount: payloadAssets.length,
    contractorsCount: payloadContractors.length,
    ppmScheduleCount: payloadPpmItems.length,
    changeLogCount: payloadChangeLogs.length,
    target,
    triggeredBy: userEmail || 'Estates Staff (Local)',
    autoTriggered,
    stats,
    assets: payloadAssets,
    contractors: payloadContractors,
    ppmScheduleItems: payloadPpmItems,
    changeLogEntries: payloadChangeLogs,
    metadata: {
      appVersion: '2.18.0',
      exportedFrom: 'Goodenough College Asset & PPM Tracker',
      environment: 'production',
      backupScope:
        backupType === 'ppm_schedule'
          ? 'PPM Schedule Only'
          : backupType === 'assets'
          ? 'Asset Register Only'
          : backupType === 'contractors'
          ? 'Contractors & Suppliers Only'
          : backupType === 'changelog'
          ? 'Estates CAFM Change Log Only'
          : 'Full CAFM Database',
    },
  };

  try {
    const jsonStr = JSON.stringify(snapshot);
    snapshot.fileSizeBytes = new Blob([jsonStr]).size;
  } catch {
    snapshot.fileSizeBytes = 0;
  }

  return snapshot;
}

/**
 * Triggers a browser download of the snapshot as a formatted JSON file.
 * The file name is dynamically set to include the current date.
 */
export function downloadSnapshotJsonFile(snapshot: DatabaseSnapshot): void {
  try {
    const jsonString = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', snapshot.fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.error('Failed to trigger JSON file download:', err);
    throw new Error(`Failed to download JSON file: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/**
 * Retrieves all stored snapshots from browser IndexedDB storage (or in-memory fallback), sorted newest first.
 */
export async function getStoredSnapshots(): Promise<DatabaseSnapshot[]> {
  try {
    const db = await openSnapshotDB();
    const results = await new Promise<DatabaseSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as DatabaseSnapshot[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to fetch snapshots from IndexedDB'));
    });

    if (Array.isArray(results) && results.length > 0) {
      // Merge with in-memory snapshots if any exist
      const map = new Map<string, DatabaseSnapshot>();
      results.forEach((s) => map.set(s.id, s));
      inMemorySnapshots.forEach((s) => {
        if (!map.has(s.id)) map.set(s.id, s);
      });
      const sorted = Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      inMemorySnapshots = sorted;
      return sorted;
    }
  } catch (err) {
    console.warn('Could not read snapshots from IndexedDB, using in-memory snapshots:', err);
  }
  return inMemorySnapshots;
}

/**
 * Saves a database snapshot into browser IndexedDB storage history.
 * IndexedDB has ample quota (hundreds of MBs) and avoids localStorage QuotaExceededError.
 * When Auto-Purge is enabled, automatically limits stored snapshots to the 7 most recent.
 */
export async function saveSnapshotToBrowserStorage(snapshot: DatabaseSnapshot): Promise<void> {
  const maxAllowed = isAutoPurgeEnabled() ? AUTO_PURGE_RETENTION_LIMIT : MAX_STORED_SNAPSHOTS;

  // Update in-memory fallback
  const filteredMem = inMemorySnapshots.filter((s) => s.id !== snapshot.id);
  inMemorySnapshots = [snapshot, ...filteredMem].slice(0, maxAllowed);

  try {
    const db = await openSnapshotDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.put(snapshot);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to put snapshot into IndexedDB'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    });

    // Prune excess snapshots in IndexedDB according to retention limit
    try {
      const all = await getStoredSnapshots();
      if (all.length > maxAllowed) {
        const excess = all.slice(maxAllowed);
        const pruneTx = db.transaction(IDB_STORE_NAME, 'readwrite');
        const pruneStore = pruneTx.objectStore(IDB_STORE_NAME);
        excess.forEach((s) => pruneStore.delete(s.id));
      }
    } catch {
      // non-fatal pruning warning
    }
  } catch (err) {
    console.warn('IndexedDB write warning (in-memory snapshot preserved):', err);
  }
}

/**
 * Deletes a snapshot from browser IndexedDB storage by its ID.
 */
export async function deleteSnapshotFromBrowserStorage(snapshotId: string): Promise<void> {
  inMemorySnapshots = inMemorySnapshots.filter((s) => s.id !== snapshotId);
  try {
    const db = await openSnapshotDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.delete(snapshotId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to delete snapshot from IndexedDB'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to delete snapshot from IndexedDB:', err);
  }
}

/**
 * Clears all snapshots stored in browser storage (IndexedDB & memory).
 */
export async function clearAllStoredSnapshots(): Promise<void> {
  inMemorySnapshots = [];
  try {
    const db = await openSnapshotDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to clear snapshots from IndexedDB'));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to clear snapshots from IndexedDB:', err);
  }
}

/**
 * Checks whether auto-snapshots are enabled by user setting (default: true).
 */
export function isAutoSnapshotEnabled(): boolean {
  try {
    const setting = localStorage.getItem(AUTO_SNAPSHOT_ENABLED_KEY);
    return setting === null ? true : setting === 'true';
  } catch {
    return true;
  }
}

/**
 * Sets the auto-snapshot toggle preference.
 */
export function setAutoSnapshotEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_SNAPSHOT_ENABLED_KEY, String(enabled));
  } catch (err) {
    console.error('Failed to store auto-snapshot preference:', err);
  }
}

/**
 * Checks whether auto-purge is enabled (default: true).
 * When enabled, only the 7 most recent daily snapshots are preserved in browser storage.
 */
export function isAutoPurgeEnabled(): boolean {
  try {
    const setting = localStorage.getItem(AUTO_PURGE_ENABLED_KEY);
    return setting === null ? true : setting === 'true';
  } catch {
    return true;
  }
}

/**
 * Sets the auto-purge toggle preference.
 */
export function setAutoPurgeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_PURGE_ENABLED_KEY, String(enabled));
  } catch (err) {
    console.error('Failed to store auto-purge preference:', err);
  }
}

/**
 * Purges stored snapshots exceeding the specified retention limit (default: 7).
 * Removes them from IndexedDB and in-memory cache, returning the number of purged snapshots.
 */
export async function purgeOldSnapshots(maxToKeep: number = AUTO_PURGE_RETENTION_LIMIT): Promise<number> {
  try {
    const all = await getStoredSnapshots();
    if (all.length <= maxToKeep) {
      return 0;
    }

    const toKeep = all.slice(0, maxToKeep);
    const toPurge = all.slice(maxToKeep);

    inMemorySnapshots = toKeep;

    const db = await openSnapshotDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      toPurge.forEach((s) => store.delete(s.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to purge old snapshots'));
    });

    return toPurge.length;
  } catch (err) {
    console.warn('Error during auto-purge of old snapshots:', err);
    return 0;
  }
}

/**
 * Gets the date string (YYYY-MM-DD) of the last auto-triggered snapshot.
 */
export function getLastAutoSnapshotDate(): string | null {
  try {
    return localStorage.getItem(LAST_AUTO_SNAPSHOT_KEY);
  } catch {
    return null;
  }
}

/**
 * Main function to automatically or manually trigger a database snapshot
 * with the current date as the file name.
 *
 * Supports backup to:
 * - 'cloud_json': triggers download of JSON file named with current date
 * - 'browser_storage': saves snapshot into browser IndexedDB storage repository
 * - 'both': saves to browser storage AND triggers cloud JSON download
 * - 'firestore_cloud': uploads snapshot record to cloud Firestore collection
 */
export async function triggerDatabaseSnapshot({
  assets,
  contractors,
  changeLogs = [],
  target,
  backupType = 'all',
  userEmail,
  autoTriggered = false,
  includeTimeInFileName = false,
  onSaveToCloud,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  changeLogs?: SessionChangeLogEntry[];
  target: SnapshotTarget;
  backupType?: BackupType;
  userEmail?: string | null;
  autoTriggered?: boolean;
  includeTimeInFileName?: boolean;
  onSaveToCloud?: (snapshot: DatabaseSnapshot) => Promise<void>;
}): Promise<DatabaseSnapshot> {
  const snapshot = createDatabaseSnapshotPayload({
    assets,
    contractors,
    changeLogs,
    target,
    backupType,
    userEmail,
    autoTriggered,
    includeTimeInFileName,
  });

  // 1. If target requires cloud JSON file or 'both', trigger file download FIRST
  // This guarantees the user's export succeeds regardless of any secondary storage issues
  if (target === 'cloud_json' || target === 'both') {
    downloadSnapshotJsonFile(snapshot);
  }

  // 2. Persist to browser storage (IndexedDB)
  if (target === 'browser_storage' || target === 'both' || target === 'cloud_json') {
    try {
      await saveSnapshotToBrowserStorage(snapshot);
    } catch (saveErr) {
      console.warn('Saving snapshot to browser storage encountered warning:', saveErr);
      if (target === 'browser_storage') {
        throw new Error(`Failed to save to browser storage: ${saveErr instanceof Error ? saveErr.message : String(saveErr)}`);
      }
    }
  }

  // 3. If target is firestore cloud or callback provided, push to cloud DB
  if ((target === 'firestore_cloud' || target === 'both') && onSaveToCloud) {
    try {
      await onSaveToCloud(snapshot);
      try {
        await saveSnapshotToBrowserStorage(snapshot);
      } catch {
        // non-blocking local record
      }
    } catch (err) {
      console.warn('Cloud database snapshot upload encountered error:', err);
      if (target === 'firestore_cloud') {
        throw err;
      }
    }
  }

  return snapshot;
}

/**
 * Automatically triggers a database snapshot if none has been generated today.
 * Saves to browser storage and records the date.
 */
export async function checkAndTriggerDailyAutoSnapshot({
  assets,
  contractors,
  userEmail,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  userEmail?: string | null;
}): Promise<DatabaseSnapshot | null> {
  if (!isAutoSnapshotEnabled()) return null;
  if (!assets || assets.length === 0) return null;

  const today = formatDateForFileName(new Date());
  const lastDate = getLastAutoSnapshotDate();

  if (lastDate === today) {
    // Already triggered today
    return null;
  }

  try {
    const snapshot = await triggerDatabaseSnapshot({
      assets,
      contractors,
      target: 'browser_storage',
      backupType: 'all',
      userEmail: userEmail || 'Automated Daily System',
      autoTriggered: true,
      includeTimeInFileName: false,
    });

    localStorage.setItem(LAST_AUTO_SNAPSHOT_KEY, today);

    if (isAutoPurgeEnabled()) {
      await purgeOldSnapshots(AUTO_PURGE_RETENTION_LIMIT);
    }

    return snapshot;
  } catch (err) {
    console.warn('Auto-snapshot check failed:', err);
    return null;
  }
}

/**
 * Validates whether an imported object conforms to a DatabaseSnapshot structure,
 * handling separate PPM Schedule, Asset List, Contractors, or Full backups.
 */
export function validateSnapshotData(raw: unknown): {
  valid: boolean;
  error?: string;
  snapshot?: DatabaseSnapshot;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Snapshot payload must be a JSON object.' };
  }

  const data = raw as Partial<DatabaseSnapshot>;

  const hasAssets = Array.isArray(data.assets) && data.assets.length > 0;
  const hasContractors = Array.isArray(data.contractors) && data.contractors.length > 0;
  const hasPpm = Array.isArray(data.ppmScheduleItems) && data.ppmScheduleItems.length > 0;
  const hasChangeLogs = Array.isArray(data.changeLogEntries) && data.changeLogEntries.length > 0;

  if (!hasAssets && !hasContractors && !hasPpm && !hasChangeLogs) {
    return {
      valid: false,
      error: 'Snapshot file contains no valid Assets, PPM Schedule items, Contractors, or Change Log records.',
    };
  }

  // Detect backup type if not explicitly set
  let detectedType: BackupType = data.backupType || 'all';
  if (!data.backupType) {
    if (hasChangeLogs && !hasAssets && !hasContractors && !hasPpm) {
      detectedType = 'changelog';
    } else if (hasPpm && !hasAssets && !hasContractors) {
      detectedType = 'ppm_schedule';
    } else if (hasContractors && !hasAssets) {
      detectedType = 'contractors';
    } else if (hasAssets && !hasContractors) {
      detectedType = 'assets';
    } else {
      detectedType = 'all';
    }
  }

  // Verify basic asset properties if assets present
  if (data.assets && data.assets.length > 0) {
    const sample = data.assets[0];
    if (!sample.id || !sample.assetCode || !sample.assetDescription) {
      return {
        valid: false,
        error: 'Assets in snapshot are missing required fields (id, assetCode, assetDescription).',
      };
    }
  }

  // Verify PPM schedule properties if PPM schedule present
  if (data.ppmScheduleItems && data.ppmScheduleItems.length > 0) {
    const samplePpm = data.ppmScheduleItems[0];
    if (!samplePpm.assetId || !samplePpm.assetCode) {
      return {
        valid: false,
        error: 'PPM schedule items in snapshot are missing required fields (assetId, assetCode).',
      };
    }
  }

  // Verify Change Log properties if change log entries present
  if (data.changeLogEntries && data.changeLogEntries.length > 0) {
    const sampleChange = data.changeLogEntries[0];
    if (!sampleChange.id || !sampleChange.title || !sampleChange.action) {
      return {
        valid: false,
        error: 'Change Log entries in snapshot are missing required fields (id, title, action).',
      };
    }
  }

  const assetsList = Array.isArray(data.assets) ? data.assets : [];
  const contractorsList = Array.isArray(data.contractors) ? data.contractors : [];
  const ppmList = Array.isArray(data.ppmScheduleItems) ? data.ppmScheduleItems : [];
  const changeLogList = Array.isArray(data.changeLogEntries) ? data.changeLogEntries : [];

  const validatedSnapshot: DatabaseSnapshot = {
    id: data.id || `snapshot-imported-${Date.now()}`,
    fileName: data.fileName || generateSnapshotFileName(new Date(), false, detectedType),
    snapshotDate: data.snapshotDate || formatDateForFileName(new Date()),
    createdAt: data.createdAt || new Date().toISOString(),
    version: data.version || '2.0.0',
    organization: data.organization || 'Goodenough College London',
    backupType: detectedType,
    assetsCount: assetsList.length,
    contractorsCount: contractorsList.length,
    ppmScheduleCount: ppmList.length,
    changeLogCount: changeLogList.length,
    fileSizeBytes: data.fileSizeBytes || 0,
    target: data.target || 'cloud_json',
    triggeredBy: data.triggeredBy || 'Imported File',
    stats: data.stats || (assetsList.length > 0 ? calculateSummaryStats(assetsList) : undefined),
    assets: assetsList,
    contractors: contractorsList,
    ppmScheduleItems: ppmList,
    changeLogEntries: changeLogList,
    metadata: data.metadata,
  };

  return { valid: true, snapshot: validatedSnapshot };
}
