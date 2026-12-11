import {
  AssetItem,
  BackupSectionKey,
  BackupType,
  CalloutRecord,
  ComplianceRiskSnapshotItem,
  ContractorSupplier,
  DatabaseSnapshot,
  ManagedTeamMember,
  PersonalJob,
  PpmScheduleItem,
  SessionChangeLogEntry,
  SnapshotTarget,
} from '../types';
import { calculateSummaryStats, sanitizeDocId } from './storage';
import { extractComplianceRiskItems, extractPpmScheduleItems } from '../firebase';
import { DEFAULT_COMPANY_ID, getActiveCompanyId, scopedStorageKey } from './companyContext';

const SNAPSHOTS_STORAGE_KEY = 'jam_college_db_snapshots_v1';
const LAST_AUTO_SNAPSHOT_KEY = 'jam_college_last_auto_snapshot_date_v1';
const AUTO_SNAPSHOT_ENABLED_KEY = 'jam_college_auto_snapshot_enabled_v1';
export const AUTO_PURGE_ENABLED_KEY = 'jam_college_auto_purge_snapshots_enabled_v1';
export const AUTO_PURGE_RETENTION_LIMIT = 7;
const MAX_STORED_SNAPSHOTS = 35;

const IDB_DB_NAME = 'jam_college_snapshots_idb_v1';
const IDB_STORE_NAME = 'snapshots';

export interface BackupSectionMeta {
  key: BackupSectionKey;
  label: string;
  shortLabel: string;
  description: string;
  fileSlug: string;
  collectionPath: string;
  privatePerUser?: boolean;
  adminOnly?: boolean;
}

export const BACKUP_SECTIONS: BackupSectionMeta[] = [
  {
    key: 'register',
    label: 'Register',
    shortLabel: 'Register',
    description: 'Asset register catalog, buildings, locations, systems & statuses',
    fileSlug: 'register',
    collectionPath: '/assets',
  },
  {
    key: 'compliance_risk',
    label: 'Compliance & Risk Intelligence',
    shortLabel: 'Compliance & Risk',
    description: 'SFG20 tiers/codes, BSRIA risk scores, PPM schedules, permits & logs',
    fileSlug: 'compliance_risk',
    collectionPath: '/ppm_schedules',
  },
  {
    key: 'contractors',
    label: 'Contractors',
    shortLabel: 'Contractors',
    description: 'Approved trades, account numbers, SLAs & 24/7 emergency hotlines',
    fileSlug: 'contractors',
    collectionPath: '/contractors',
  },
  {
    key: 'callouts',
    label: 'Callouts',
    shortLabel: 'Callouts',
    description: 'Active, ongoing & closed reactive maintenance callout records',
    fileSlug: 'callouts',
    collectionPath: '/callouts',
  },
  {
    key: 'my_jobs',
    label: 'My Jobs',
    shortLabel: 'My Jobs',
    description: 'Strictly private per-user Kanban jobs (Aware, Started, Ongoing, Completed)',
    fileSlug: 'my_jobs',
    collectionPath: '/personal_jobs',
    privatePerUser: true,
  },
  {
    key: 'changelog',
    label: 'Change Log',
    shortLabel: 'Change Log',
    description: 'Shared Estates CAFM modification history & user audit trail',
    fileSlug: 'changelog',
    collectionPath: '/changelog',
  },
  {
    key: 'users',
    label: 'Users',
    shortLabel: 'Users',
    description: 'Administrator-managed 6-digit PIN team member access roster',
    fileSlug: 'users',
    collectionPath: '/team_members',
    adminOnly: true,
  },
];

export const BACKUP_SECTION_MAP: Record<BackupSectionKey, BackupSectionMeta> = BACKUP_SECTIONS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<BackupSectionKey, BackupSectionMeta>
);

export function getBackupScopeLabel(scope?: BackupType | null): string {
  if (!scope || scope === 'all' || scope === 'full') return 'All Sections';
  if (scope === 'assets') return 'Register';
  if (scope === 'ppm_schedule') return 'Compliance & Risk Intelligence';
  return BACKUP_SECTION_MAP[scope as BackupSectionKey]?.label || 'All Sections';
}

export function normalizeBackupScope(snap: DatabaseSnapshot): 'all' | BackupSectionKey {
  const raw = snap.backupType;
  if (raw === 'register' || raw === 'assets') return 'register';
  if (raw === 'compliance_risk' || raw === 'ppm_schedule') return 'compliance_risk';
  if (raw === 'contractors') return 'contractors';
  if (raw === 'callouts') return 'callouts';
  if (raw === 'my_jobs') return 'my_jobs';
  if (raw === 'changelog') return 'changelog';
  if (raw === 'users') return 'users';
  if (raw === 'all' || raw === 'full') return 'all';

  // Infer from legacy payloads without explicit backupType
  const sections = getAvailableSectionsInSnapshot(snap, { isAdmin: true });
  if (sections.length === 1) return sections[0];
  return 'all';
}

/**
 * Lists every section actually present and permitted to be restored from a given snapshot.
 */
export function getAvailableSectionsInSnapshot(
  snap: DatabaseSnapshot,
  options?: { isAdmin?: boolean; ownerUid?: string | null; allowImportedPrivate?: boolean }
): BackupSectionKey[] {
  const isAdmin = Boolean(options?.isAdmin);
  const ownerUid = options?.ownerUid || null;
  const allowImportedPrivate = Boolean(options?.allowImportedPrivate);
  const found: BackupSectionKey[] = [];

  const hasAssets = Array.isArray(snap.assets) && snap.assets.length > 0;
  const hasCompliance =
    (Array.isArray(snap.complianceRiskItems) && snap.complianceRiskItems.length > 0) ||
    (Array.isArray(snap.ppmScheduleItems) && snap.ppmScheduleItems.length > 0) ||
    (hasAssets && (snap.backupType === 'all' || snap.backupType === 'full' || !snap.backupType));
  const hasContractors = Array.isArray(snap.contractors) && snap.contractors.length > 0;
  const hasCallouts = Array.isArray(snap.callouts) && snap.callouts.length > 0;
  const hasChangeLogs = Array.isArray(snap.changeLogEntries) && snap.changeLogEntries.length > 0;
  const hasPersonalJobs =
    Array.isArray(snap.personalJobs) &&
    snap.personalJobs.length > 0 &&
    (allowImportedPrivate || !snap.ownerUid || !ownerUid || snap.ownerUid === ownerUid);
  const hasUsers =
    isAdmin && Array.isArray(snap.teamMembers) && snap.teamMembers.length > 0;

  // Respect explicit single-section backupType so a Register-only backup does not also claim Compliance
  const explicit = snap.backupType;
  if (explicit === 'register' || explicit === 'assets') {
    if (hasAssets || snap.assetsCount === 0) return ['register'];
  }
  if (explicit === 'compliance_risk' || explicit === 'ppm_schedule') {
    return ['compliance_risk'];
  }
  if (explicit === 'contractors') {
    return ['contractors'];
  }
  if (explicit === 'callouts') {
    return ['callouts'];
  }
  if (explicit === 'my_jobs') {
    if (allowImportedPrivate || !snap.ownerUid || !ownerUid || snap.ownerUid === ownerUid) {
      return ['my_jobs'];
    }
    return [];
  }
  if (explicit === 'changelog') {
    return ['changelog'];
  }
  if (explicit === 'users') {
    return isAdmin ? ['users'] : [];
  }

  if (hasAssets) found.push('register');
  if (hasCompliance) found.push('compliance_risk');
  if (hasContractors) found.push('contractors');
  if (hasCallouts) found.push('callouts');
  if (hasPersonalJobs) found.push('my_jobs');
  if (hasChangeLogs) found.push('changelog');
  if (hasUsers) found.push('users');

  return found;
}

export function getSnapshotSectionRecordCount(
  snap: DatabaseSnapshot,
  section: BackupSectionKey
): number {
  switch (section) {
    case 'register':
      return snap.assetsCount ?? snap.assets?.length ?? 0;
    case 'compliance_risk':
      return (
        snap.complianceRiskCount ??
        snap.complianceRiskItems?.length ??
        snap.ppmScheduleCount ??
        snap.ppmScheduleItems?.length ??
        snap.assets?.length ??
        0
      );
    case 'contractors':
      return snap.contractorsCount ?? snap.contractors?.length ?? 0;
    case 'callouts':
      return snap.calloutsCount ?? snap.callouts?.length ?? 0;
    case 'my_jobs':
      return snap.personalJobsCount ?? snap.personalJobs?.length ?? 0;
    case 'changelog':
      return snap.changeLogCount ?? snap.changeLogEntries?.length ?? 0;
    case 'users':
      return snap.usersCount ?? snap.teamMembers?.length ?? 0;
    default:
      return 0;
  }
}

export function getSnapshotSummaryText(snap: DatabaseSnapshot, isAdmin: boolean = false): string {
  const scope = normalizeBackupScope(snap);
  if (scope === 'register') return `${getSnapshotSectionRecordCount(snap, 'register')} assets`;
  if (scope === 'compliance_risk') return `${getSnapshotSectionRecordCount(snap, 'compliance_risk')} compliance records`;
  if (scope === 'contractors') return `${getSnapshotSectionRecordCount(snap, 'contractors')} contractors`;
  if (scope === 'callouts') return `${getSnapshotSectionRecordCount(snap, 'callouts')} callouts`;
  if (scope === 'my_jobs') return `${getSnapshotSectionRecordCount(snap, 'my_jobs')} personal jobs`;
  if (scope === 'changelog') return `${getSnapshotSectionRecordCount(snap, 'changelog')} audit events`;
  if (scope === 'users') return `${getSnapshotSectionRecordCount(snap, 'users')} users`;

  const available = getAvailableSectionsInSnapshot(snap, { isAdmin, allowImportedPrivate: true });
  const parts: string[] = [];
  if (available.includes('register')) parts.push(`${getSnapshotSectionRecordCount(snap, 'register')} assets`);
  if (available.includes('contractors')) parts.push(`${getSnapshotSectionRecordCount(snap, 'contractors')} contractors`);
  if (available.includes('callouts')) parts.push(`${getSnapshotSectionRecordCount(snap, 'callouts')} callouts`);
  if (available.includes('my_jobs')) parts.push(`${getSnapshotSectionRecordCount(snap, 'my_jobs')} jobs`);
  if (available.includes('changelog')) parts.push(`${getSnapshotSectionRecordCount(snap, 'changelog')} logs`);
  if (available.includes('users')) parts.push(`${getSnapshotSectionRecordCount(snap, 'users')} users`);
  return parts.length > 0 ? parts.slice(0, 3).join(' · ') + (parts.length > 3 ? ` +${parts.length - 3}` : '') : `${snap.assetsCount} assets`;
}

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

export function formatDateForFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeForFileName(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');
  return `${hours}${mins}${secs}`;
}

export function generateSnapshotFileName(
  date: Date = new Date(),
  includeTime = false,
  backupType: BackupType = 'all'
): string {
  const dateStr = formatDateForFileName(date);
  let prefix = 'estates_cafm_all_sections_backup';
  if (backupType === 'register' || backupType === 'assets') {
    prefix = 'estates_cafm_register_backup';
  } else if (backupType === 'compliance_risk' || backupType === 'ppm_schedule') {
    prefix = 'estates_cafm_compliance_risk_backup';
  } else if (backupType === 'contractors') {
    prefix = 'estates_cafm_contractors_backup';
  } else if (backupType === 'callouts') {
    prefix = 'estates_cafm_callouts_backup';
  } else if (backupType === 'my_jobs') {
    prefix = 'estates_cafm_my_jobs_backup';
  } else if (backupType === 'changelog') {
    prefix = 'estates_cafm_changelog_backup';
  } else if (backupType === 'users') {
    prefix = 'estates_cafm_users_backup';
  }

  if (includeTime) {
    const timeStr = formatTimeForFileName(date);
    return `${prefix}_${dateStr}_${timeStr}.json`;
  }
  return `${prefix}_${dateStr}.json`;
}

export function createDatabaseSnapshotPayload({
  assets,
  contractors,
  callouts = [],
  personalJobs = [],
  changeLogs = [],
  teamMembers = [],
  target = 'cloud_json',
  backupType = 'all',
  userEmail,
  ownerUid,
  ownerName,
  isAdmin = false,
  autoTriggered = false,
  includeTimeInFileName = false,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts?: CalloutRecord[];
  personalJobs?: PersonalJob[];
  changeLogs?: SessionChangeLogEntry[];
  teamMembers?: ManagedTeamMember[];
  target?: SnapshotTarget;
  backupType?: BackupType;
  userEmail?: string | null;
  ownerUid?: string | null;
  ownerName?: string | null;
  isAdmin?: boolean;
  autoTriggered?: boolean;
  includeTimeInFileName?: boolean;
}): DatabaseSnapshot {
  if (backupType === 'users' && !isAdmin) {
    throw new Error('Only an Estates Administrator can create a Users roster backup.');
  }

  const now = new Date();
  const dateStr = formatDateForFileName(now);
  const timeStr = formatTimeForFileName(now);
  const normalizedScope: 'all' | BackupSectionKey =
    backupType === 'assets'
      ? 'register'
      : backupType === 'ppm_schedule'
      ? 'compliance_risk'
      : backupType === 'full'
      ? 'all'
      : backupType;

  const fileName = generateSnapshotFileName(now, includeTimeInFileName, normalizedScope);
  const snapshotId = sanitizeDocId(
    `snapshot-${normalizedScope}-${dateStr}-${timeStr}-${Math.random().toString(36).substring(2, 6)}`
  );

  const stats = calculateSummaryStats(assets);
  const scopedPersonalJobs = ownerUid
    ? personalJobs.filter((j) => j.ownerUid === ownerUid)
    : [];

  let payloadAssets: AssetItem[] = [];
  let payloadContractors: ContractorSupplier[] = [];
  let payloadPpmItems: PpmScheduleItem[] = [];
  let payloadComplianceItems: ComplianceRiskSnapshotItem[] = [];
  let payloadCallouts: CalloutRecord[] = [];
  let payloadPersonalJobs: PersonalJob[] = [];
  let payloadChangeLogs: SessionChangeLogEntry[] = [];
  let payloadTeamMembers: ManagedTeamMember[] = [];
  const includedSections: BackupSectionKey[] = [];

  if (normalizedScope === 'register') {
    payloadAssets = assets;
    includedSections.push('register');
  } else if (normalizedScope === 'compliance_risk') {
    payloadComplianceItems = extractComplianceRiskItems(assets);
    payloadPpmItems = extractPpmScheduleItems(assets);
    includedSections.push('compliance_risk');
  } else if (normalizedScope === 'contractors') {
    payloadContractors = contractors;
    includedSections.push('contractors');
  } else if (normalizedScope === 'callouts') {
    payloadCallouts = callouts;
    includedSections.push('callouts');
  } else if (normalizedScope === 'my_jobs') {
    payloadPersonalJobs = scopedPersonalJobs;
    includedSections.push('my_jobs');
  } else if (normalizedScope === 'changelog') {
    payloadChangeLogs = changeLogs;
    includedSections.push('changelog');
  } else if (normalizedScope === 'users') {
    payloadTeamMembers = teamMembers;
    includedSections.push('users');
  } else {
    // 'all'
    payloadAssets = assets;
    payloadComplianceItems = extractComplianceRiskItems(assets);
    payloadPpmItems = extractPpmScheduleItems(assets);
    payloadContractors = contractors;
    payloadCallouts = callouts;
    payloadChangeLogs = changeLogs;
    includedSections.push('register', 'compliance_risk', 'contractors', 'callouts', 'changelog');
    if (ownerUid) {
      payloadPersonalJobs = scopedPersonalJobs;
      includedSections.push('my_jobs');
    }
    if (isAdmin) {
      payloadTeamMembers = teamMembers;
      includedSections.push('users');
    }
  }

  const snapshot: DatabaseSnapshot = {
    id: snapshotId,
    fileName,
    snapshotDate: dateStr,
    createdAt: now.toISOString(),
    version: '3.0.0',
    organization: 'Estates CAFM',
    companyId: getActiveCompanyId(),
    backupType: normalizedScope,
    includedSections,
    ownerUid: (normalizedScope === 'my_jobs' || normalizedScope === 'all') && ownerUid ? ownerUid : undefined,
    ownerName: (normalizedScope === 'my_jobs' || normalizedScope === 'all') && ownerName ? ownerName : undefined,
    assetsCount: payloadAssets.length,
    contractorsCount: payloadContractors.length,
    ppmScheduleCount: payloadPpmItems.length,
    complianceRiskCount: payloadComplianceItems.length,
    calloutsCount: payloadCallouts.length,
    personalJobsCount: payloadPersonalJobs.length,
    changeLogCount: payloadChangeLogs.length,
    usersCount: payloadTeamMembers.length,
    target,
    triggeredBy: ownerName || userEmail || 'Estates Staff (Local)',
    autoTriggered,
    stats,
    assets: payloadAssets,
    contractors: payloadContractors,
    ppmScheduleItems: payloadPpmItems,
    complianceRiskItems: payloadComplianceItems,
    callouts: payloadCallouts,
    personalJobs: payloadPersonalJobs,
    changeLogEntries: payloadChangeLogs,
    teamMembers: payloadTeamMembers,
    metadata: {
      appVersion: '3.0.0',
      exportedFrom: 'Estates CAFM Portal',
      environment: 'production',
      backupScope: getBackupScopeLabel(normalizedScope),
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
 * Sanitizes a snapshot read from shared local IndexedDB so private My Jobs and Admin-only Users
 * data are strictly isolated by ownerUid and admin role even on shared devices.
 */
export function filterSnapshotVisibilityForUser(
  snapshots: DatabaseSnapshot[],
  options?: { ownerUid?: string | null; isAdmin?: boolean; companyId?: string | null }
): DatabaseSnapshot[] {
  const ownerUid = options?.ownerUid || null;
  const isAdmin = Boolean(options?.isAdmin);
  const activeCid = options?.companyId || getActiveCompanyId();

  const visible: DatabaseSnapshot[] = [];
  for (const snap of snapshots) {
    // Strictly isolate snapshots by companyId (legacy snapshots without companyId belong to primary company)
    const snapCompanyId = snap.companyId || DEFAULT_COMPANY_ID;
    if (snapCompanyId !== activeCid) {
      continue;
    }

    const scope = normalizeBackupScope(snap);

    if (scope === 'users' && !isAdmin) {
      continue;
    }

    if (scope === 'my_jobs') {
      if (!ownerUid || (snap.ownerUid && snap.ownerUid !== ownerUid)) {
        continue;
      }
      visible.push(snap);
      continue;
    }

    // For 'all' snapshots stored locally, strip private My Jobs belonging to another user and Users if not Admin
    if (scope === 'all') {
      const stripMyJobs = Boolean(
        snap.personalJobs &&
        snap.personalJobs.length > 0 &&
        (!ownerUid || (snap.ownerUid && snap.ownerUid !== ownerUid))
      );
      const stripUsers = Boolean(snap.teamMembers && snap.teamMembers.length > 0 && !isAdmin);

      if (stripMyJobs || stripUsers) {
        visible.push({
          ...snap,
          personalJobs: stripMyJobs ? [] : snap.personalJobs,
          personalJobsCount: stripMyJobs ? 0 : snap.personalJobsCount,
          teamMembers: stripUsers ? [] : snap.teamMembers,
          usersCount: stripUsers ? 0 : snap.usersCount,
          includedSections: (snap.includedSections || []).filter(
            (s) => !(stripMyJobs && s === 'my_jobs') && !(stripUsers && s === 'users')
          ),
        });
        continue;
      }
    }

    visible.push(snap);
  }

  return visible;
}

export async function getStoredSnapshots(options?: {
  ownerUid?: string | null;
  isAdmin?: boolean;
  companyId?: string | null;
}): Promise<DatabaseSnapshot[]> {
  let rawList: DatabaseSnapshot[] = inMemorySnapshots;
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
      const map = new Map<string, DatabaseSnapshot>();
      results.forEach((s) => map.set(s.id, s));
      inMemorySnapshots.forEach((s) => {
        if (!map.has(s.id)) map.set(s.id, s);
      });
      rawList = Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      inMemorySnapshots = rawList;
    }
  } catch (err) {
    console.warn('Could not read snapshots from IndexedDB, using in-memory snapshots:', err);
  }

  if (options) {
    return filterSnapshotVisibilityForUser(rawList, options);
  }
  const activeCid = getActiveCompanyId();
  return rawList.filter((s) => (s.companyId || DEFAULT_COMPANY_ID) === activeCid);
}

export async function saveSnapshotToBrowserStorage(snapshot: DatabaseSnapshot): Promise<void> {
  const maxAllowed = isAutoPurgeEnabled() ? AUTO_PURGE_RETENTION_LIMIT * 4 : MAX_STORED_SNAPSHOTS;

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

export function isAutoSnapshotEnabled(): boolean {
  try {
    const setting = localStorage.getItem(AUTO_SNAPSHOT_ENABLED_KEY);
    return setting === null ? true : setting === 'true';
  } catch {
    return true;
  }
}

export function setAutoSnapshotEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_SNAPSHOT_ENABLED_KEY, String(enabled));
  } catch (err) {
    console.error('Failed to store auto-snapshot preference:', err);
  }
}

export function isAutoPurgeEnabled(): boolean {
  try {
    const setting = localStorage.getItem(AUTO_PURGE_ENABLED_KEY);
    return setting === null ? true : setting === 'true';
  } catch {
    return true;
  }
}

export function setAutoPurgeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_PURGE_ENABLED_KEY, String(enabled));
  } catch (err) {
    console.error('Failed to store auto-purge preference:', err);
  }
}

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

export function getLastAutoSnapshotDate(): string | null {
  try {
    return localStorage.getItem(scopedStorageKey(LAST_AUTO_SNAPSHOT_KEY));
  } catch {
    return null;
  }
}

export async function triggerDatabaseSnapshot({
  assets,
  contractors,
  callouts = [],
  personalJobs = [],
  changeLogs = [],
  teamMembers = [],
  target,
  backupType = 'all',
  userEmail,
  ownerUid,
  ownerName,
  isAdmin = false,
  autoTriggered = false,
  includeTimeInFileName = false,
  onSaveToCloud,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts?: CalloutRecord[];
  personalJobs?: PersonalJob[];
  changeLogs?: SessionChangeLogEntry[];
  teamMembers?: ManagedTeamMember[];
  target: SnapshotTarget;
  backupType?: BackupType;
  userEmail?: string | null;
  ownerUid?: string | null;
  ownerName?: string | null;
  isAdmin?: boolean;
  autoTriggered?: boolean;
  includeTimeInFileName?: boolean;
  onSaveToCloud?: (
    snapshot: DatabaseSnapshot,
    options?: { ownerUid?: string; isAdmin?: boolean }
  ) => Promise<void>;
}): Promise<DatabaseSnapshot> {
  const snapshot = createDatabaseSnapshotPayload({
    assets,
    contractors,
    callouts,
    personalJobs,
    changeLogs,
    teamMembers,
    target,
    backupType,
    userEmail,
    ownerUid,
    ownerName,
    isAdmin,
    autoTriggered,
    includeTimeInFileName,
  });

  if (target === 'cloud_json' || target === 'both') {
    downloadSnapshotJsonFile(snapshot);
  }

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

  if ((target === 'firestore_cloud' || target === 'both') && onSaveToCloud) {
    try {
      await onSaveToCloud(snapshot, {
        ownerUid: ownerUid || undefined,
        isAdmin,
      });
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

export async function checkAndTriggerDailyAutoSnapshot({
  assets,
  contractors,
  callouts = [],
  changeLogs = [],
  userEmail,
}: {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts?: CalloutRecord[];
  changeLogs?: SessionChangeLogEntry[];
  userEmail?: string | null;
}): Promise<DatabaseSnapshot | null> {
  if (!isAutoSnapshotEnabled()) return null;
  if (!assets || assets.length === 0) return null;

  const today = formatDateForFileName(new Date());
  const lastDate = getLastAutoSnapshotDate();

  if (lastDate === today) {
    return null;
  }

  try {
    const snapshot = await triggerDatabaseSnapshot({
      assets,
      contractors,
      callouts,
      changeLogs,
      target: 'browser_storage',
      backupType: 'all',
      userEmail: userEmail || 'Automated Daily System',
      autoTriggered: true,
      includeTimeInFileName: false,
    });

    localStorage.setItem(scopedStorageKey(LAST_AUTO_SNAPSHOT_KEY), today);

    if (isAutoPurgeEnabled()) {
      await purgeOldSnapshots(AUTO_PURGE_RETENTION_LIMIT * 4);
    }

    return snapshot;
  } catch (err) {
    console.warn('Auto-snapshot check failed:', err);
    return null;
  }
}

/**
 * Builds a composite "All Sections" snapshot from the newest available individual or full backup
 * for each permitted section so users can restore all sections in one action even when backups are stored individually.
 */
export function buildCombinedLatestSnapshot(
  snapshots: DatabaseSnapshot[],
  options?: { ownerUid?: string | null; isAdmin?: boolean }
): { snapshot: DatabaseSnapshot | null; sourcesBySection: Partial<Record<BackupSectionKey, DatabaseSnapshot>> } {
  const isAdmin = Boolean(options?.isAdmin);
  const ownerUid = options?.ownerUid || null;
  const sorted = [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const sourcesBySection: Partial<Record<BackupSectionKey, DatabaseSnapshot>> = {};
  const sectionOrder: BackupSectionKey[] = isAdmin
    ? ['register', 'compliance_risk', 'contractors', 'callouts', 'my_jobs', 'changelog', 'users']
    : ['register', 'compliance_risk', 'contractors', 'callouts', 'my_jobs', 'changelog'];

  for (const section of sectionOrder) {
    const matched = sorted.find((snap) => {
      const avail = getAvailableSectionsInSnapshot(snap, { isAdmin, ownerUid });
      return avail.includes(section);
    });
    if (matched) {
      sourcesBySection[section] = matched;
    }
  }

  const includedSections = Object.keys(sourcesBySection) as BackupSectionKey[];
  if (includedSections.length === 0) {
    return { snapshot: null, sourcesBySection };
  }

  const now = new Date();
  const dateStr = formatDateForFileName(now);

  const assets = sourcesBySection.register?.assets || [];
  const complianceRiskItems =
    sourcesBySection.compliance_risk?.complianceRiskItems &&
    sourcesBySection.compliance_risk.complianceRiskItems.length > 0
      ? sourcesBySection.compliance_risk.complianceRiskItems
      : sourcesBySection.compliance_risk?.assets &&
        sourcesBySection.compliance_risk.assets.length > 0
      ? extractComplianceRiskItems(sourcesBySection.compliance_risk.assets)
      : [];
  const ppmScheduleItems = sourcesBySection.compliance_risk?.ppmScheduleItems || [];
  const contractors = sourcesBySection.contractors?.contractors || [];
  const callouts = sourcesBySection.callouts?.callouts || [];
  const personalJobs = sourcesBySection.my_jobs?.personalJobs || [];
  const changeLogEntries = sourcesBySection.changelog?.changeLogEntries || [];
  const teamMembers = isAdmin ? sourcesBySection.users?.teamMembers || [] : [];

  const newestCreatedAt = includedSections
    .map((k) => sourcesBySection[k]?.createdAt || '')
    .filter(Boolean)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || now.toISOString();

  const combined: DatabaseSnapshot = {
    id: sanitizeDocId(`snapshot-combined-latest-${dateStr}`),
    fileName: `estates_cafm_latest_all_sections_${dateStr}.json`,
    snapshotDate: dateStr,
    createdAt: newestCreatedAt,
    version: '3.0.0',
    organization: 'Estates CAFM',
    backupType: 'all',
    includedSections,
    ownerUid: ownerUid || undefined,
    assetsCount: assets.length,
    contractorsCount: contractors.length,
    ppmScheduleCount: ppmScheduleItems.length,
    complianceRiskCount: complianceRiskItems.length || ppmScheduleItems.length,
    calloutsCount: callouts.length,
    personalJobsCount: personalJobs.length,
    changeLogCount: changeLogEntries.length,
    usersCount: teamMembers.length,
    target: 'firestore_cloud',
    triggeredBy: 'Latest Individual Backups Combined',
    assets,
    contractors,
    ppmScheduleItems,
    complianceRiskItems,
    callouts,
    personalJobs,
    changeLogEntries,
    teamMembers,
    metadata: {
      appVersion: '3.0.0',
      exportedFrom: 'Estates CAFM Portal',
      backupScope: 'All Sections (Latest Available)',
    },
  };

  return { snapshot: combined, sourcesBySection };
}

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
  const hasCompliance = Array.isArray(data.complianceRiskItems) && data.complianceRiskItems.length > 0;
  const hasCallouts = Array.isArray(data.callouts) && data.callouts.length > 0;
  const hasPersonalJobs = Array.isArray(data.personalJobs) && data.personalJobs.length > 0;
  const hasChangeLogs = Array.isArray(data.changeLogEntries) && data.changeLogEntries.length > 0;
  const hasUsers = Array.isArray(data.teamMembers) && data.teamMembers.length > 0;

  if (
    !hasAssets &&
    !hasContractors &&
    !hasPpm &&
    !hasCompliance &&
    !hasCallouts &&
    !hasPersonalJobs &&
    !hasChangeLogs &&
    !hasUsers
  ) {
    return {
      valid: false,
      error: 'Snapshot file contains no valid Estates CAFM section records.',
    };
  }

  let detectedType: BackupType = data.backupType || 'all';
  if (detectedType === 'assets') detectedType = 'register';
  if (detectedType === 'ppm_schedule') detectedType = 'compliance_risk';
  if (detectedType === 'full') detectedType = 'all';

  if (!data.backupType) {
    const presentCount = [
      hasAssets,
      hasCompliance || hasPpm,
      hasContractors,
      hasCallouts,
      hasPersonalJobs,
      hasChangeLogs,
      hasUsers,
    ].filter(Boolean).length;

    if (presentCount === 1) {
      if (hasAssets) detectedType = 'register';
      else if (hasCompliance || hasPpm) detectedType = 'compliance_risk';
      else if (hasContractors) detectedType = 'contractors';
      else if (hasCallouts) detectedType = 'callouts';
      else if (hasPersonalJobs) detectedType = 'my_jobs';
      else if (hasChangeLogs) detectedType = 'changelog';
      else if (hasUsers) detectedType = 'users';
    } else {
      detectedType = 'all';
    }
  }

  if (data.assets && data.assets.length > 0) {
    const sample = data.assets[0];
    if (!sample.id || !sample.assetCode || !sample.assetDescription) {
      return {
        valid: false,
        error: 'Register assets in snapshot are missing required fields (id, assetCode, assetDescription).',
      };
    }
  }

  if (data.complianceRiskItems && data.complianceRiskItems.length > 0) {
    const sample = data.complianceRiskItems[0];
    if (!sample.assetId || !sample.assetCode) {
      return {
        valid: false,
        error: 'Compliance & Risk items in snapshot are missing required fields (assetId, assetCode).',
      };
    }
  }

  if (data.ppmScheduleItems && data.ppmScheduleItems.length > 0) {
    const samplePpm = data.ppmScheduleItems[0];
    if (!samplePpm.assetId || !samplePpm.assetCode) {
      return {
        valid: false,
        error: 'PPM schedule items in snapshot are missing required fields (assetId, assetCode).',
      };
    }
  }

  if (data.callouts && data.callouts.length > 0) {
    const sampleCallout = data.callouts[0];
    if (!sampleCallout.id || !sampleCallout.defectDescription) {
      return {
        valid: false,
        error: 'Callout records in snapshot are missing required fields (id, defectDescription).',
      };
    }
  }

  if (data.personalJobs && data.personalJobs.length > 0) {
    const sampleJob = data.personalJobs[0];
    if (!sampleJob.id || !sampleJob.title || !sampleJob.stage) {
      return {
        valid: false,
        error: 'My Jobs records in snapshot are missing required fields (id, title, stage).',
      };
    }
  }

  if (data.changeLogEntries && data.changeLogEntries.length > 0) {
    const sampleChange = data.changeLogEntries[0];
    if (!sampleChange.id || !sampleChange.title || !sampleChange.action) {
      return {
        valid: false,
        error: 'Change Log entries in snapshot are missing required fields (id, title, action).',
      };
    }
  }

  if (data.teamMembers && data.teamMembers.length > 0) {
    const sampleUser = data.teamMembers[0];
    if (!sampleUser.id || !sampleUser.username || !sampleUser.name) {
      return {
        valid: false,
        error: 'Users roster records in snapshot are missing required fields (id, username, name).',
      };
    }
  }

  const assetsList = Array.isArray(data.assets) ? data.assets : [];
  const contractorsList = Array.isArray(data.contractors) ? data.contractors : [];
  const ppmList = Array.isArray(data.ppmScheduleItems) ? data.ppmScheduleItems : [];
  const complianceList = Array.isArray(data.complianceRiskItems) ? data.complianceRiskItems : [];
  const calloutsList = Array.isArray(data.callouts) ? data.callouts : [];
  const personalJobsList = Array.isArray(data.personalJobs) ? data.personalJobs : [];
  const changeLogList = Array.isArray(data.changeLogEntries) ? data.changeLogEntries : [];
  const teamMembersList = Array.isArray(data.teamMembers) ? data.teamMembers : [];

  const validatedSnapshot: DatabaseSnapshot = {
    id: data.id || `snapshot-imported-${Date.now()}`,
    fileName: data.fileName || generateSnapshotFileName(new Date(), false, detectedType),
    snapshotDate: data.snapshotDate || formatDateForFileName(new Date()),
    createdAt: data.createdAt || new Date().toISOString(),
    version: data.version || '3.0.0',
    organization: data.organization || 'Estates CAFM',
    backupType: detectedType,
    includedSections: data.includedSections,
    ownerUid: data.ownerUid,
    ownerName: data.ownerName,
    assetsCount: assetsList.length,
    contractorsCount: contractorsList.length,
    ppmScheduleCount: ppmList.length,
    complianceRiskCount: complianceList.length || ppmList.length,
    calloutsCount: calloutsList.length,
    personalJobsCount: personalJobsList.length,
    changeLogCount: changeLogList.length,
    usersCount: teamMembersList.length,
    fileSizeBytes: data.fileSizeBytes || 0,
    target: data.target || 'cloud_json',
    triggeredBy: data.triggeredBy || 'Imported File',
    stats: data.stats || (assetsList.length > 0 ? calculateSummaryStats(assetsList) : undefined),
    assets: assetsList,
    contractors: contractorsList,
    ppmScheduleItems: ppmList,
    complianceRiskItems: complianceList,
    callouts: calloutsList,
    personalJobs: personalJobsList,
    changeLogEntries: changeLogList,
    teamMembers: teamMembersList,
    metadata: data.metadata,
  };

  return { valid: true, snapshot: validatedSnapshot };
}
