import type {
  CompanyBackupCounts,
  CompanyBackupDataset,
  CompanyBackupModuleKey,
  CompanyBackupRecord,
  CompanyFullBackupPayload,
} from '../types';

export const MAX_COMPANY_BACKUP_SLOTS = 3;
export const COMPANY_BACKUP_SCHEMA_VERSION = 2;

export interface CompanyBackupModuleMeta {
  key: CompanyBackupModuleKey;
  label: string;
  description: string;
}

export const COMPANY_BACKUP_MODULES: CompanyBackupModuleMeta[] = [
  {
    key: 'assets_ppm',
    label: 'Assets & Multi-Frequency PPM Regimes',
    description: 'Full asset register, SFG20/BSRIA risk data, maintenance logs & PPM regimes',
  },
  {
    key: 'contractors',
    label: 'Contractors & Suppliers',
    description: 'Approved trade directory, account numbers, SLAs & 24/7 emergency contacts',
  },
  {
    key: 'callouts_reactive',
    label: 'Callouts & Reactive Breakdown Jobs',
    description: 'Active/closed contractor callouts and field engineer reactive breakdown tickets',
  },
  {
    key: 'finance',
    label: 'Purchase Orders & Cost Code Budgets',
    description: 'Phase 3 POs, quotes/invoices metadata, approval history & annual cost code budgets',
  },
  {
    key: 'documents_checklists',
    label: 'Compliance Documents & SFG20 Checklists',
    description: 'Phase 1 Document Vault metadata (certificates & expiries) and checklist templates',
  },
  {
    key: 'contractor_portal',
    label: 'Magic-Link Contractor Portal',
    description: 'Phase 4 active/revoked contractor dispatch links and review queue submissions',
  },
  {
    key: 'team_users',
    label: 'Team Members & Access Roster',
    description: 'Company user directory, roles & job titles (PIN credentials remain encrypted)',
  },
  {
    key: 'changelog',
    label: 'Company Audit Change Log',
    description: 'Recorded company modification stream and user attribution history',
  },
];

export const ALL_COMPANY_BACKUP_MODULES: CompanyBackupModuleKey[] = COMPANY_BACKUP_MODULES.map(
  (m) => m.key
);

export function buildCompanyBackupCounts(data: Partial<CompanyBackupDataset>): CompanyBackupCounts {
  return {
    assets: Array.isArray(data.assets) ? data.assets.length : 0,
    ppmRegimes: Array.isArray(data.ppmRegimes) ? data.ppmRegimes.length : 0,
    checklistTemplates: Array.isArray(data.checklistTemplates) ? data.checklistTemplates.length : 0,
    documents: Array.isArray(data.documents) ? data.documents.length : 0,
    contractors: Array.isArray(data.contractors) ? data.contractors.length : 0,
    callouts: Array.isArray(data.callouts) ? data.callouts.length : 0,
    reactiveJobs: Array.isArray(data.reactiveJobs) ? data.reactiveJobs.length : 0,
    purchaseOrders: Array.isArray(data.purchaseOrders) ? data.purchaseOrders.length : 0,
    costCodes: Array.isArray(data.costCodes) ? data.costCodes.length : 0,
    contractorLinks: Array.isArray(data.contractorLinks) ? data.contractorLinks.length : 0,
    contractorSubmissions: Array.isArray(data.contractorSubmissions)
      ? data.contractorSubmissions.length
      : 0,
    teamMembers: Array.isArray(data.teamMembers) ? data.teamMembers.length : 0,
    changeLogs: Array.isArray(data.changeLogs) ? data.changeLogs.length : 0,
  };
}

export function buildCompanyBackupFileName(
  companyCodeOrId: string,
  date: Date = new Date()
): string {
  const safeSlug = (companyCodeOrId || 'company')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'company';

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  return `${safeSlug}_full_backup_${yyyy}-${mm}-${dd}_${hh}-${min}.json`;
}

export function sortCompanyBackupsDesc<T extends Pick<CompanyBackupRecord, 'id' | 'createdAt'>>(
  records: T[]
): T[] {
  return [...records].sort((a, b) => {
    const tA = Date.parse(a.createdAt || '') || 0;
    const tB = Date.parse(b.createdAt || '') || 0;
    if (tB !== tA) return tB - tA;
    return (b.id || '').localeCompare(a.id || '');
  });
}

/**
 * Enforces the strict rolling N-slot retention policy (default 3 slots per company).
 * Returns the newest `maxSlots` records to keep and the older records to delete.
 */
export function enforceRollingBackupSlots<T extends Pick<CompanyBackupRecord, 'id' | 'createdAt'>>(
  records: T[],
  maxSlots: number = MAX_COMPANY_BACKUP_SLOTS
): { kept: T[]; pruned: T[] } {
  const safeLimit = Math.max(1, maxSlots);
  const byId = new Map<string, T>();
  for (const r of records) {
    if (r?.id) byId.set(r.id, r);
  }
  const sorted = sortCompanyBackupsDesc(Array.from(byId.values()));
  return {
    kept: sorted.slice(0, safeLimit),
    pruned: sorted.slice(safeLimit),
  };
}

export function getBackupSlotLabel(slotIndex: number): string {
  if (slotIndex === 0) return 'Slot 1 · Latest';
  if (slotIndex === 1) return 'Slot 2 · Previous';
  if (slotIndex === 2) return 'Slot 3 · Oldest';
  return `Slot ${slotIndex + 1}`;
}

export function formatBackupFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface RollbackDiffRow {
  moduleKey: CompanyBackupModuleKey;
  label: string;
  currentCount: number;
  backupCount: number;
  delta: number;
  changed: boolean;
}

export function computeRollbackDiffRows(
  current: CompanyBackupCounts,
  backup: CompanyBackupCounts
): RollbackDiffRow[] {
  const rows: Array<{
    moduleKey: CompanyBackupModuleKey;
    label: string;
    currentCount: number;
    backupCount: number;
  }> = [
    {
      moduleKey: 'assets_ppm',
      label: 'Assets',
      currentCount: current.assets,
      backupCount: backup.assets,
    },
    {
      moduleKey: 'assets_ppm',
      label: 'Multi-Frequency PPM Regimes',
      currentCount: current.ppmRegimes,
      backupCount: backup.ppmRegimes,
    },
    {
      moduleKey: 'contractors',
      label: 'Contractors & Suppliers',
      currentCount: current.contractors,
      backupCount: backup.contractors,
    },
    {
      moduleKey: 'callouts_reactive',
      label: 'Callouts',
      currentCount: current.callouts,
      backupCount: backup.callouts,
    },
    {
      moduleKey: 'callouts_reactive',
      label: 'Reactive Breakdown Jobs',
      currentCount: current.reactiveJobs,
      backupCount: backup.reactiveJobs,
    },
    {
      moduleKey: 'finance',
      label: 'Purchase Orders',
      currentCount: current.purchaseOrders,
      backupCount: backup.purchaseOrders,
    },
    {
      moduleKey: 'finance',
      label: 'Cost Code Budgets',
      currentCount: current.costCodes,
      backupCount: backup.costCodes,
    },
    {
      moduleKey: 'documents_checklists',
      label: 'Compliance Documents',
      currentCount: current.documents,
      backupCount: backup.documents,
    },
    {
      moduleKey: 'documents_checklists',
      label: 'SFG20 Checklist Templates',
      currentCount: current.checklistTemplates,
      backupCount: backup.checklistTemplates,
    },
    {
      moduleKey: 'contractor_portal',
      label: 'Contractor Portal Links & Submissions',
      currentCount: current.contractorLinks + current.contractorSubmissions,
      backupCount: backup.contractorLinks + backup.contractorSubmissions,
    },
    {
      moduleKey: 'team_users',
      label: 'Team Members',
      currentCount: current.teamMembers,
      backupCount: backup.teamMembers,
    },
    {
      moduleKey: 'changelog',
      label: 'Change Log Events',
      currentCount: current.changeLogs,
      backupCount: backup.changeLogs,
    },
  ];

  return rows.map((r) => ({
    ...r,
    delta: r.backupCount - r.currentCount,
    changed: r.backupCount !== r.currentCount,
  }));
}

/**
 * Returns true if no backup exists yet for today's date (YYYY-MM-DD local).
 */
export function shouldRunAutoDailyCompanyBackup(
  existingBackups: Pick<CompanyBackupRecord, 'createdAt'>[],
  now: Date = new Date()
): boolean {
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  return !existingBackups.some((b) => {
    const parsed = new Date(b.createdAt);
    if (Number.isNaN(parsed.getTime())) return false;
    const key = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(
      parsed.getDate()
    ).padStart(2, '0')}`;
    return key === todayKey;
  });
}

export interface ImportedBackupValidationResult {
  valid: boolean;
  payload?: CompanyFullBackupPayload;
  error?: string;
  companyMismatchWarning?: string;
}

/**
 * Validates an uploaded JSON backup file (supports both Schema v2 Full Company Backups
 * and legacy Schema v1 DatabaseSnapshot JSON files downloaded previously).
 */
export function validateImportedBackupJson(
  rawText: string,
  expectedCompanyId: string
): ImportedBackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      error: 'The selected file is not valid JSON. Please choose a downloaded Estates CAFM backup (.json) file.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup file structure is empty or unreadable.' };
  }

  const obj = parsed as Record<string, unknown>;

  // Format A: Schema v2 CompanyFullBackupPayload
  if (obj.meta && typeof obj.meta === 'object' && obj.data && typeof obj.data === 'object') {
    const meta = obj.meta as Partial<CompanyBackupRecord>;
    const rawData = obj.data as Partial<CompanyBackupDataset>;
    const normalizedData: CompanyBackupDataset = {
      assets: Array.isArray(rawData.assets) ? rawData.assets : [],
      ppmRegimes: Array.isArray(rawData.ppmRegimes) ? rawData.ppmRegimes : [],
      checklistTemplates: Array.isArray(rawData.checklistTemplates)
        ? rawData.checklistTemplates
        : [],
      documents: Array.isArray(rawData.documents) ? rawData.documents : [],
      contractors: Array.isArray(rawData.contractors) ? rawData.contractors : [],
      callouts: Array.isArray(rawData.callouts) ? rawData.callouts : [],
      reactiveJobs: Array.isArray(rawData.reactiveJobs) ? rawData.reactiveJobs : [],
      purchaseOrders: Array.isArray(rawData.purchaseOrders) ? rawData.purchaseOrders : [],
      costCodes: Array.isArray(rawData.costCodes) ? rawData.costCodes : [],
      contractorLinks: Array.isArray(rawData.contractorLinks) ? rawData.contractorLinks : [],
      contractorSubmissions: Array.isArray(rawData.contractorSubmissions)
        ? rawData.contractorSubmissions
        : [],
      teamMembers: Array.isArray(rawData.teamMembers) ? rawData.teamMembers : [],
      changeLogs: Array.isArray(rawData.changeLogs) ? rawData.changeLogs : [],
    };

    const counts = buildCompanyBackupCounts(normalizedData);
    const totalRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);
    if (totalRecords === 0) {
      return { valid: false, error: 'This backup file contains 0 restorable records.' };
    }

    const fileCompanyId = (meta.companyId || '').trim();
    const mismatch =
      fileCompanyId &&
      expectedCompanyId &&
      fileCompanyId.toLowerCase() !== expectedCompanyId.toLowerCase()
        ? `Warning: This backup file was exported from "${meta.companyName || fileCompanyId}" (${fileCompanyId}), which differs from your active company (${expectedCompanyId}).`
        : undefined;

    const payload: CompanyFullBackupPayload = {
      schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : COMPANY_BACKUP_SCHEMA_VERSION,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : meta.createdAt || new Date().toISOString(),
      meta: {
        id: meta.id || `imported-${Date.now()}`,
        companyId: fileCompanyId || expectedCompanyId,
        companyName: meta.companyName || 'Imported Backup',
        companyCode: meta.companyCode,
        createdAt: meta.createdAt || new Date().toISOString(),
        createdBy: meta.createdBy || 'Uploaded JSON File',
        trigger: meta.trigger === 'auto_daily' || meta.trigger === 'pre_rollback' ? meta.trigger : 'manual',
        fileName: meta.fileName || 'uploaded_backup.json',
        fileSizeBytes: rawText.length,
        counts,
        schemaVersion: COMPANY_BACKUP_SCHEMA_VERSION,
      },
      data: normalizedData,
    };

    return { valid: true, payload, companyMismatchWarning: mismatch };
  }

  // Format B: Legacy DatabaseSnapshot JSON compatibility
  if (
    Array.isArray(obj.assets) ||
    Array.isArray(obj.contractors) ||
    Array.isArray(obj.callouts) ||
    Array.isArray(obj.teamMembers)
  ) {
    const normalizedData: CompanyBackupDataset = {
      assets: Array.isArray(obj.assets) ? (obj.assets as CompanyBackupDataset['assets']) : [],
      ppmRegimes: [],
      checklistTemplates: [],
      documents: [],
      contractors: Array.isArray(obj.contractors)
        ? (obj.contractors as CompanyBackupDataset['contractors'])
        : [],
      callouts: Array.isArray(obj.callouts)
        ? (obj.callouts as CompanyBackupDataset['callouts'])
        : [],
      reactiveJobs: [],
      purchaseOrders: [],
      costCodes: [],
      contractorLinks: [],
      contractorSubmissions: [],
      teamMembers: Array.isArray(obj.teamMembers)
        ? (obj.teamMembers as CompanyBackupDataset['teamMembers'])
        : [],
      changeLogs: Array.isArray(obj.changeLogEntries)
        ? (obj.changeLogEntries as CompanyBackupDataset['changeLogs'])
        : [],
    };
    const counts = buildCompanyBackupCounts(normalizedData);
    const fileCompanyId = typeof obj.companyId === 'string' ? obj.companyId.trim() : '';
    const mismatch =
      fileCompanyId &&
      expectedCompanyId &&
      fileCompanyId.toLowerCase() !== expectedCompanyId.toLowerCase()
        ? `Warning: This legacy backup file belongs to company "${fileCompanyId}", not "${expectedCompanyId}".`
        : undefined;

    return {
      valid: true,
      payload: {
        schemaVersion: 1,
        exportedAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
        meta: {
          id: typeof obj.id === 'string' ? obj.id : `legacy-${Date.now()}`,
          companyId: fileCompanyId || expectedCompanyId,
          companyName: 'Legacy Snapshot Import',
          createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
          createdBy: typeof obj.createdBy === 'string' ? obj.createdBy : 'Legacy Backup File',
          trigger: 'manual',
          fileName: typeof obj.fileName === 'string' ? obj.fileName : 'legacy_backup.json',
          fileSizeBytes: rawText.length,
          counts,
          schemaVersion: 1,
        },
        data: normalizedData,
      },
      companyMismatchWarning: mismatch,
    };
  }

  return {
    valid: false,
    error: 'Unrecognised JSON format. Please upload a valid Estates CAFM company backup (.json) file.',
  };
}
