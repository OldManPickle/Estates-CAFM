import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import {
  deleteObject,
  getBlob,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { auth, db, storage } from '../firebase';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';
import type {
  CompanyBackupDataset,
  CompanyBackupRecord,
  CompanyBackupTrigger,
  CompanyFullBackupPayload,
} from '../types';
import {
  buildCompanyBackupCounts,
  buildCompanyBackupFileName,
  COMPANY_BACKUP_SCHEMA_VERSION,
  enforceRollingBackupSlots,
  MAX_COMPANY_BACKUP_SLOTS,
  sortCompanyBackupsDesc,
  validateImportedBackupJson,
} from '../utils/companyBackupHelpers';

const COMPANY_BACKUPS_COLLECTION = 'company_backups';
const IDB_NAME = 'estates_cafm_company_backups_idb_v1';
const IDB_STORE = 'backup_payloads';

function backupsCollectionRef(companyId: string) {
  return companyId === DEFAULT_COMPANY_ID
    ? collection(db, COMPANY_BACKUPS_COLLECTION)
    : collection(db, 'companies', companyId, COMPANY_BACKUPS_COLLECTION);
}

function backupDocRef(companyId: string, backupId: string) {
  return companyId === DEFAULT_COMPANY_ID
    ? doc(db, COMPANY_BACKUPS_COLLECTION, backupId)
    : doc(db, 'companies', companyId, COMPANY_BACKUPS_COLLECTION, backupId);
}

function cleanMetadataForFirestore(record: CompanyBackupRecord): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: record.id,
    companyId: record.companyId,
    companyName: record.companyName.slice(0, 160),
    createdAt: record.createdAt.slice(0, 64),
    createdBy: record.createdBy.slice(0, 160),
    trigger: record.trigger,
    fileName: record.fileName.slice(0, 200),
    fileSizeBytes: Math.max(0, Math.round(record.fileSizeBytes || 0)),
    counts: record.counts,
    schemaVersion: record.schemaVersion,
  };
  if (record.companyCode) out.companyCode = record.companyCode.slice(0, 40);
  if (record.storagePath) out.storagePath = record.storagePath.slice(0, 300);
  if (record.downloadUrl) out.downloadUrl = record.downloadUrl.slice(0, 2000);
  if (record.note) out.note = record.note.slice(0, 300);
  if (typeof record.isLocalFallback === 'boolean') out.isLocalFallback = record.isLocalFallback;
  return out;
}

// ============================================================================
// IndexedDB Storage Helpers (strictly isolated by meta.companyId on read)
// ============================================================================

function openBackupIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open backup IndexedDB'));
  });
}

async function putPayloadInIdb(payload: CompanyFullBackupPayload): Promise<void> {
  try {
    const idb = await openBackupIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({ id: payload.meta.id, companyId: payload.meta.companyId, payload });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB put failed'));
    });
  } catch (err) {
    console.warn('[companyBackupService] IndexedDB write skipped:', err);
  }
}

async function getPayloadFromIdb(
  backupId: string,
  expectedCompanyId: string
): Promise<CompanyFullBackupPayload | null> {
  try {
    const idb = await openBackupIdb();
    const record = await new Promise<{ id: string; companyId: string; payload: CompanyFullBackupPayload } | undefined>(
      (resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(backupId);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB get failed'));
      }
    );
    if (!record?.payload) return null;
    if (record.companyId !== expectedCompanyId) return null;
    return record.payload;
  } catch {
    return null;
  }
}

async function listLocalMetadataFromIdb(companyId: string): Promise<CompanyBackupRecord[]> {
  try {
    const idb = await openBackupIdb();
    const all = await new Promise<Array<{ id: string; companyId: string; payload: CompanyFullBackupPayload }>>(
      (resolve, reject) => {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error || new Error('IndexedDB getAll failed'));
      }
    );
    return sortCompanyBackupsDesc(
      all
        .filter((row) => row.companyId === companyId && row.payload?.meta)
        .map((row) => row.payload.meta)
    );
  } catch {
    return [];
  }
}

async function deletePayloadFromIdb(backupId: string): Promise<void> {
  try {
    const idb = await openBackupIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(backupId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
    });
  } catch {
    // Ignore local cleanup failure
  }
}

// ============================================================================
// Cloud + Rolling 3-Slot Operations
// ============================================================================

export async function listCompanyBackups(
  companyId: string,
  options: { isDemoMode?: boolean } = {}
): Promise<CompanyBackupRecord[]> {
  const localRecords = await listLocalMetadataFromIdb(companyId);
  let cloudRecords: CompanyBackupRecord[] = [];

  if (!options.isDemoMode && auth?.currentUser) {
    try {
      const snap = await getDocs(backupsCollectionRef(companyId));
      snap.forEach((docSnap) => {
        const data = docSnap.data() as CompanyBackupRecord;
        if (data?.id && data.companyId === companyId) {
          cloudRecords.push(data);
        }
      });
    } catch (err) {
      console.warn('[companyBackupService] Could not fetch cloud backup list:', err);
    }
  }

  // Cloud metadata takes precedence over local cache for matching IDs
  const merged = new Map<string, CompanyBackupRecord>();
  for (const local of localRecords) {
    merged.set(local.id, local);
  }
  for (const cloud of cloudRecords) {
    merged.set(cloud.id, cloud);
  }

  const { kept } = enforceRollingBackupSlots(Array.from(merged.values()), MAX_COMPANY_BACKUP_SLOTS);
  return kept;
}

export async function deleteCompanyBackup(
  record: CompanyBackupRecord,
  options: { isDemoMode?: boolean } = {}
): Promise<void> {
  await deletePayloadFromIdb(record.id);

  if (options.isDemoMode || !auth?.currentUser) return;

  if (record.storagePath) {
    try {
      await deleteObject(storageRef(storage, record.storagePath));
    } catch {
      // File may already be deleted or stored locally only
    }
  }

  try {
    await deleteDoc(backupDocRef(record.companyId, record.id));
  } catch (err) {
    console.warn('[companyBackupService] Failed to delete backup metadata doc:', err);
  }
}

export interface CreateCompanyBackupInput {
  companyId: string;
  companyName: string;
  companyCode?: string;
  createdBy: string;
  trigger: CompanyBackupTrigger;
  note?: string;
  data: CompanyBackupDataset;
  isDemoMode?: boolean;
}

/**
 * Creates a full Phase 1–4 company backup, uploads the JSON payload to
 * tenant-isolated Firebase Storage, saves metadata in Firestore, caches in IndexedDB,
 * and enforces the strict 3-slot rolling retention limit by pruning older backups.
 */
export async function createCompanyBackup(
  input: CreateCompanyBackupInput
): Promise<{
  created: CompanyBackupRecord;
  backups: CompanyBackupRecord[];
  prunedCount: number;
}> {
  const now = new Date();
  const createdAt = now.toISOString();
  const backupId = sanitizeDocId(
    `bak-${input.companyId}-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}-${Math.random()
      .toString(36)
      .slice(2, 6)}`
  );

  const fileName = buildCompanyBackupFileName(input.companyCode || input.companyId, now);
  const counts = buildCompanyBackupCounts(input.data);

  const meta: CompanyBackupRecord = {
    id: backupId,
    companyId: input.companyId,
    companyName: input.companyName || input.companyId,
    companyCode: input.companyCode,
    createdAt,
    createdBy: input.createdBy || 'Company Admin',
    trigger: input.trigger,
    fileName,
    fileSizeBytes: 0,
    counts,
    schemaVersion: COMPANY_BACKUP_SCHEMA_VERSION,
    ...(input.note ? { note: input.note } : {}),
  };

  const payload: CompanyFullBackupPayload = {
    schemaVersion: COMPANY_BACKUP_SCHEMA_VERSION,
    exportedAt: createdAt,
    meta,
    data: input.data,
  };

  const jsonString = JSON.stringify(payload);
  const jsonBlob = new Blob([jsonString], { type: 'application/json' });
  meta.fileSizeBytes = jsonBlob.size;

  // Upload full JSON payload to tenant-isolated Firebase Storage (up to 25 MB)
  let uploadedToCloud = false;
  if (!input.isDemoMode && auth?.currentUser) {
    const path = `tenants/${input.companyId}/backups/${backupId}.json`;
    try {
      const fileRef = storageRef(storage, path);
      await uploadBytes(fileRef, jsonBlob, {
        contentType: 'application/json',
        customMetadata: {
          companyId: input.companyId,
          trigger: input.trigger,
          createdAt,
        },
      });
      const downloadUrl = await getDownloadURL(fileRef);
      meta.storagePath = path;
      meta.downloadUrl = downloadUrl;
      meta.isLocalFallback = false;
      uploadedToCloud = true;
    } catch (storageErr) {
      console.warn('[companyBackupService] Storage upload fell back to local browser vault:', storageErr);
      meta.isLocalFallback = true;
    }
  } else {
    meta.isLocalFallback = true;
  }

  // Always save full payload into company-scoped IndexedDB for instant download/restore
  await putPayloadInIdb(payload);

  // Persist lightweight metadata doc in company-isolated Firestore collection
  if (!input.isDemoMode && auth?.currentUser) {
    try {
      await setDoc(backupDocRef(input.companyId, backupId), cleanMetadataForFirestore(meta), {
        merge: true,
      });
    } catch (fsErr) {
      console.warn('[companyBackupService] Could not persist backup metadata to Firestore:', fsErr);
      if (!uploadedToCloud) {
        meta.isLocalFallback = true;
      }
    }
  }

  // Enforce strict 3-slot rolling retention across cloud + local
  const allLocal = await listLocalMetadataFromIdb(input.companyId);
  let allCloud: CompanyBackupRecord[] = [];
  if (!input.isDemoMode && auth?.currentUser) {
    try {
      const snap = await getDocs(backupsCollectionRef(input.companyId));
      snap.forEach((docSnap) => {
        const d = docSnap.data() as CompanyBackupRecord;
        if (d?.id && d.companyId === input.companyId) {
          allCloud.push(d);
        }
      });
    } catch {
      // Use local + created
    }
  }

  const combinedMap = new Map<string, CompanyBackupRecord>();
  for (const rec of [...allLocal, ...allCloud, meta]) {
    combinedMap.set(rec.id, rec);
  }

  const { kept, pruned } = enforceRollingBackupSlots(
    Array.from(combinedMap.values()),
    MAX_COMPANY_BACKUP_SLOTS
  );

  for (const oldRecord of pruned) {
    await deleteCompanyBackup(oldRecord, { isDemoMode: input.isDemoMode });
  }

  return {
    created: meta,
    backups: kept,
    prunedCount: pruned.length,
  };
}

/**
 * Loads the complete CompanyFullBackupPayload (from IndexedDB cache or Firebase Storage).
 */
export async function loadCompanyBackupPayload(
  record: CompanyBackupRecord
): Promise<CompanyFullBackupPayload> {
  // 1. Try local IndexedDB first
  const cached = await getPayloadFromIdb(record.id, record.companyId);
  if (cached) return cached;

  // 2. Download from Firebase Storage
  let rawText = '';
  if (record.storagePath) {
    try {
      const blob = await getBlob(storageRef(storage, record.storagePath));
      rawText = await blob.text();
    } catch (blobErr) {
      if (!record.downloadUrl) {
        throw blobErr instanceof Error
          ? blobErr
          : new Error('Unable to download backup file from cloud storage.');
      }
    }
  }

  if (!rawText && record.downloadUrl) {
    const resp = await fetch(record.downloadUrl);
    if (!resp.ok) {
      throw new Error(`Cloud backup download failed (HTTP ${resp.status}).`);
    }
    rawText = await resp.text();
  }

  if (!rawText) {
    throw new Error(
      'This backup was saved locally on another browser and has no cloud file attached. Create a fresh backup to store it in cloud storage.'
    );
  }

  const validation = validateImportedBackupJson(rawText, record.companyId);
  if (!validation.valid || !validation.payload) {
    throw new Error(validation.error || 'Backup file is corrupted or unreadable.');
  }

  // Preserve original Firestore metadata on hydrated payload
  const hydrated: CompanyFullBackupPayload = {
    ...validation.payload,
    meta: { ...validation.payload.meta, ...record },
  };
  await putPayloadInIdb(hydrated);
  return hydrated;
}

/**
 * Triggers a clean browser download of the full company backup JSON file.
 */
export function triggerBackupJsonDownload(payload: CompanyFullBackupPayload): void {
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = payload.meta.fileName || buildCompanyBackupFileName(payload.meta.companyId);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Seeds 3 realistic rolling backup slots strictly inside Demo Mode so visitors
 * exploring the Interactive Guided Tour can inspect all 3 slots, download JSON,
 * and preview the Before -> After Safe Rollback comparison modal immediately.
 */
export async function ensureDemoCompanyBackups(params: {
  companyId: string;
  companyName: string;
  companyCode?: string;
  data: CompanyBackupDataset;
}): Promise<CompanyBackupRecord[]> {
  const existing = await listLocalMetadataFromIdb(params.companyId);
  if (existing.length >= MAX_COMPANY_BACKUP_SLOTS) {
    return enforceRollingBackupSlots(existing, MAX_COMPANY_BACKUP_SLOTS).kept;
  }

  const now = new Date();
  const makeDate = (daysAgo: number, hour: number, minute: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute, 0);

  const slotDefs: Array<{
    id: string;
    date: Date;
    trigger: CompanyBackupTrigger;
    createdBy: string;
    sliceAssets: number;
    slicePos: number;
    sliceContractors: number;
  }> = [
    {
      id: `demo-bak-${params.companyId}-slot-1`,
      date: makeDate(0, 8, 15),
      trigger: 'auto_daily',
      createdBy: 'Auto Daily (Estates Cloud)',
      sliceAssets: 0,
      slicePos: 0,
      sliceContractors: 0,
    },
    {
      id: `demo-bak-${params.companyId}-slot-2`,
      date: makeDate(1, 16, 40),
      trigger: 'manual',
      createdBy: 'Chris Vasta (Admin)',
      sliceAssets: 2,
      slicePos: 1,
      sliceContractors: 0,
    },
    {
      id: `demo-bak-${params.companyId}-slot-3`,
      date: makeDate(2, 8, 15),
      trigger: 'auto_daily',
      createdBy: 'Auto Daily (Estates Cloud)',
      sliceAssets: 4,
      slicePos: 2,
      sliceContractors: 1,
    },
  ];

  const createdRecords: CompanyBackupRecord[] = [];
  for (const def of slotDefs) {
    const slotData: CompanyBackupDataset = {
      ...params.data,
      assets:
        def.sliceAssets > 0 && params.data.assets.length > def.sliceAssets + 5
          ? params.data.assets.slice(0, params.data.assets.length - def.sliceAssets)
          : params.data.assets,
      purchaseOrders:
        def.slicePos > 0 && params.data.purchaseOrders.length > def.slicePos
          ? params.data.purchaseOrders.slice(0, params.data.purchaseOrders.length - def.slicePos)
          : params.data.purchaseOrders,
      contractors:
        def.sliceContractors > 0 && params.data.contractors.length > def.sliceContractors + 2
          ? params.data.contractors.slice(0, params.data.contractors.length - def.sliceContractors)
          : params.data.contractors,
    };

    const createdAt = def.date.toISOString();
    const meta: CompanyBackupRecord = {
      id: def.id,
      companyId: params.companyId,
      companyName: params.companyName,
      companyCode: params.companyCode,
      createdAt,
      createdBy: def.createdBy,
      trigger: def.trigger,
      fileName: buildCompanyBackupFileName(params.companyCode || params.companyId, def.date),
      fileSizeBytes: 0,
      counts: buildCompanyBackupCounts(slotData),
      schemaVersion: COMPANY_BACKUP_SCHEMA_VERSION,
      isLocalFallback: false,
    };
    const payload: CompanyFullBackupPayload = {
      schemaVersion: COMPANY_BACKUP_SCHEMA_VERSION,
      exportedAt: createdAt,
      meta,
      data: slotData,
    };
    meta.fileSizeBytes = new Blob([JSON.stringify(payload)]).size;
    await putPayloadInIdb(payload);
    createdRecords.push(meta);
  }

  return enforceRollingBackupSlots([...existing, ...createdRecords], MAX_COMPANY_BACKUP_SLOTS).kept;
}
