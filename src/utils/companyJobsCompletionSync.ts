import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  CalloutRecord,
  CompanyRecord,
  SessionChangeLogEntry,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { PublicReactiveReport } from '../types/tenantPortal';
import {
  COMPANIES_PATH,
  db,
  extractPpmScheduleItems,
  fetchAssetsFromCloud,
  fetchCalloutsFromCloud,
  fetchPersonalJobsFromCloud,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
  seedAssetsToCloud,
  seedChangeLogsToCloud,
  seedPersonalJobsToCloud,
  seedPpmSchedulesToCloud,
} from '../firebase';
import {
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  sanitizeCompanyId,
  scopedStorageKey,
} from './companyContext';
import {
  loadStoredAssets,
  sanitizeDocId,
  saveAssetsToStorage,
} from './storage';
import {
  loadCalloutsFromStorage,
  saveCalloutsToStorage,
} from './calloutStorage';
import {
  loadPersonalJobsForUser,
  savePersonalJobsForUser,
} from './personalJobsStorage';
import {
  loadLocalReactiveJobs,
  saveLocalReactiveJobs,
} from '../services/reactiveJobsService';
import { loadLocalTenantPublicReports } from '../services/tenantPortalService';
import { loadSessionChanges, saveSessionChanges } from '../data/appChanges';

import {
  buildRulesCompliantReactiveJob,
  classifyIsoDatePeriod,
  extractIsoDatePart,
  getMonthWindowContext,
  getPpmJanuaryBackfillWindow,
  normalizeAssetPpmForCurrentMonth,
  normalizeAssetsPpmList,
  normalizeCalloutForCurrentMonth,
  normalizeCalloutsList,
  normalizePersonalJobForCurrentMonth,
  normalizePersonalJobsList,
  normalizePublicReportForCurrentMonth,
  normalizeReactiveJobForCurrentMonth,
  normalizeReactiveJobsList,
  stripUndefinedFields,
  type DatePeriodBucket,
  type MonthWindowContext,
  type PpmJanuaryWindow,
} from './jobCompletionRules';

export {
  buildRulesCompliantReactiveJob,
  classifyIsoDatePeriod,
  extractIsoDatePart,
  getMonthWindowContext,
  getPpmJanuaryBackfillWindow,
  normalizeAssetPpmForCurrentMonth,
  normalizeAssetsPpmList,
  normalizeCalloutForCurrentMonth,
  normalizeCalloutsList,
  normalizePersonalJobForCurrentMonth,
  normalizePersonalJobsList,
  normalizePublicReportForCurrentMonth,
  normalizeReactiveJobForCurrentMonth,
  normalizeReactiveJobsList,
  type DatePeriodBucket,
  type MonthWindowContext,
  type PpmJanuaryWindow,
};

const STATUS_SYNC_STORAGE_PREFIX = 'estates_cafm_all_companies_status_sync_v2_jan_ppm_';
const PUBLIC_REPORTS_STORAGE_BASE = 'estates_cafm_tenant_public_reports_v1';
const BATCH_CHUNK_SIZE = 400;

// =============================================================================
// 2. LocalStorage Guard Helpers (Run-Once Per Month Sentinel)
// =============================================================================

export function getStatusSyncSentinelKey(referenceDate: Date = new Date()): string {
  const { currentMonthId } = getMonthWindowContext(referenceDate);
  return `${STATUS_SYNC_STORAGE_PREFIX}${currentMonthId}`;
}

export function hasAutoSyncedAllCompaniesStatus(referenceDate: Date = new Date()): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(getStatusSyncSentinelKey(referenceDate)) === 'true';
  } catch {
    return false;
  }
}

export function markAutoSyncedAllCompaniesStatus(referenceDate: Date = new Date()): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getStatusSyncSentinelKey(referenceDate), 'true');
    }
  } catch {
    // ignore storage errors
  }
}

// =============================================================================
// 3. Firestore Batch Writers (Only Changed Documents — Zero No-Op Writes)
// =============================================================================

async function commitCalloutUpdatesToCloud(
  callouts: CalloutRecord[],
  companyId: string
): Promise<void> {
  if (callouts.length === 0) return;
  const cid = sanitizeCompanyId(companyId);

  for (let i = 0; i < callouts.length; i += BATCH_CHUNK_SIZE) {
    const chunk = callouts.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const c of chunk) {
      const safeId = sanitizeDocId(c.id);
      const docRef =
        cid === DEFAULT_COMPANY_ID
          ? doc(db, 'callouts', safeId)
          : doc(db, 'companies', cid, 'callouts', safeId);

      const clean = stripUndefinedFields({
        ...c,
        id: safeId,
        orgId: cid,
      } as unknown as Record<string, unknown>);
      delete clean.costCentre;
      batch.set(docRef, clean);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        cid === DEFAULT_COMPANY_ID ? 'callouts' : `companies/${cid}/callouts`
      );
    }
  }
}

async function fetchReactiveJobsForCompanyOnce(companyId: string): Promise<ReactiveBreakdownJob[]> {
  const cid = sanitizeCompanyId(companyId);
  const snap = await getDocs(
    query(collection(db, 'tenants', cid, 'reactive_jobs'), limit(500))
  );
  const items: ReactiveBreakdownJob[] = [];
  snap.forEach((docSnap) => {
    items.push(docSnap.data() as ReactiveBreakdownJob);
  });
  return items;
}

async function commitReactiveJobUpdatesToCloud(
  jobs: ReactiveBreakdownJob[],
  companyId: string
): Promise<void> {
  if (jobs.length === 0) return;
  const cid = sanitizeCompanyId(companyId);

  for (let i = 0; i < jobs.length; i += BATCH_CHUNK_SIZE) {
    const chunk = jobs.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const job of chunk) {
      const clean = buildRulesCompliantReactiveJob({
        ...job,
        tenantId: cid,
      });
      batch.set(doc(db, 'tenants', cid, 'reactive_jobs', clean.id), clean);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tenants/${cid}/reactive_jobs`);
    }
  }
}

async function fetchPublicReportsForCompanyOnce(companyId: string): Promise<PublicReactiveReport[]> {
  const cid = sanitizeCompanyId(companyId);
  const snap = await getDocs(
    query(collection(db, 'tenants', cid, 'public_reports'), limit(300))
  );
  const items: PublicReactiveReport[] = [];
  snap.forEach((docSnap) => {
    items.push(docSnap.data() as PublicReactiveReport);
  });
  return items;
}

async function commitPublicReportUpdatesToCloud(
  reports: PublicReactiveReport[],
  companyId: string
): Promise<void> {
  if (reports.length === 0) return;
  const cid = sanitizeCompanyId(companyId);

  for (let i = 0; i < reports.length; i += BATCH_CHUNK_SIZE) {
    const chunk = reports.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const report of chunk) {
      const clean = stripUndefinedFields(report as unknown as Record<string, unknown>);
      batch.set(doc(db, 'tenants', cid, 'public_reports', report.id), clean);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tenants/${cid}/public_reports`);
    }
  }
}

function saveLocalPublicReportsCache(companyId: string, reports: PublicReactiveReport[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      scopedStorageKey(PUBLIC_REPORTS_STORAGE_BASE, sanitizeCompanyId(companyId)),
      JSON.stringify(reports.slice(0, 150))
    );
  } catch {
    // ignore storage errors
  }
}

// =============================================================================
// 4. Master Cross-Company Sync Orchestrator (Super Admin)
// =============================================================================

export interface CompanyCompletionSyncSummary {
  companyId: string;
  companyName: string;
  assetsUpdated: number;
  ppmLogsAdded: number;
  calloutsUpdated: number;
  reactiveJobsUpdated: number;
  publicReportsUpdated: number;
  personalJobsUpdated: number;
  totalUpdated: number;
}

export interface AllCompaniesCompletionSyncResult {
  monthId: string;
  ppmWindowLabel: string;
  companiesScanned: number;
  companiesUpdated: number;
  totalAssetsUpdated: number;
  totalPpmLogsAdded: number;
  totalCalloutsUpdated: number;
  totalReactiveJobsUpdated: number;
  totalPublicReportsUpdated: number;
  totalPersonalJobsUpdated: number;
  updatedCompanyIds: string[];
  summaries: CompanyCompletionSyncSummary[];
}

/**
 * Across EVERY company in Firestore (JAM College + all tenant companies in `/companies`):
 * - Marks all past PPMs, Contractor Callouts, In-House Reactive Jobs, QR Public Reports,
 *   and My Jobs as complete.
 * - Marks all current-month PPMs and jobs as ongoing.
 * - Preserves all future-month PPMs and jobs untouched.
 *
 * Quota-safe: skips all no-op writes and only commits documents that actually changed.
 */
export async function syncAllCompaniesCompletionStatus(params: {
  currentUser: User;
  actorIdentity: string;
  companies?: CompanyRecord[];
  referenceDate?: Date;
}): Promise<AllCompaniesCompletionSyncResult> {
  const {
    currentUser,
    actorIdentity,
    companies: initialCompanies = [],
    referenceDate = new Date(),
  } = params;

  const ctx = getMonthWindowContext(referenceDate);
  const janWindow = getPpmJanuaryBackfillWindow(ctx);
  const actorName = (actorIdentity || currentUser.displayName || currentUser.email || 'Super Admin')
    .trim()
    .slice(0, 128);

  // Build authoritative company list across Firestore + default company
  const companyMap = new Map<string, CompanyRecord>();
  for (const c of initialCompanies) {
    if (c && c.id) companyMap.set(sanitizeCompanyId(c.id), c);
  }

  try {
    const snap = await getDocs(query(collection(db, COMPANIES_PATH), limit(100)));
    snap.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (data && data.id) {
        companyMap.set(sanitizeCompanyId(data.id), data);
      }
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) throw err;
    console.warn('Could not list companies collection during status sync:', err);
  }

  if (!companyMap.has(DEFAULT_COMPANY_ID)) {
    companyMap.set(DEFAULT_COMPANY_ID, {
      id: DEFAULT_COMPANY_ID,
      name: DEFAULT_COMPANY_NAME,
      code: DEFAULT_COMPANY_CODE,
      status: 'active',
      createdAt: ctx.nowIso,
      updatedAt: ctx.nowIso,
    });
  }

  const targetCompanies = Array.from(companyMap.values());
  const summaries: CompanyCompletionSyncSummary[] = [];
  const updatedCompanyIds: string[] = [];

  let totalAssetsUpdated = 0;
  let totalPpmLogsAdded = 0;
  let totalCalloutsUpdated = 0;
  let totalReactiveJobsUpdated = 0;
  let totalPublicReportsUpdated = 0;
  let totalPersonalJobsUpdated = 0;

  for (const company of targetCompanies) {
    const cid = sanitizeCompanyId(company.id);

    // 1. Fetch all 5 collections for this company in parallel
    const [cloudAssets, cloudCallouts, cloudReactiveJobs, cloudPublicReports, cloudPersonalJobs] =
      await Promise.all([
        fetchAssetsFromCloud(cid).catch((err) => {
          if (isFirestoreQuotaError(err)) throw err;
          return loadStoredAssets(cid);
        }),
        fetchCalloutsFromCloud(cid).catch((err) => {
          if (isFirestoreQuotaError(err)) throw err;
          return loadCalloutsFromStorage(cid);
        }),
        fetchReactiveJobsForCompanyOnce(cid).catch((err) => {
          if (isFirestoreQuotaError(err)) throw err;
          return loadLocalReactiveJobs(cid);
        }),
        fetchPublicReportsForCompanyOnce(cid).catch((err) => {
          if (isFirestoreQuotaError(err)) throw err;
          return loadLocalTenantPublicReports(cid);
        }),
        fetchPersonalJobsFromCloud(currentUser.uid, cid).catch((err) => {
          if (isFirestoreQuotaError(err)) throw err;
          return loadPersonalJobsForUser(currentUser.uid, cid);
        }),
      ]);

    // 2. Apply pure current-month rules to each collection
    const assetResult = normalizeAssetsPpmList(cloudAssets, referenceDate, actorName);
    const calloutResult = normalizeCalloutsList(cloudCallouts, referenceDate, actorName);
    const reactiveResult = normalizeReactiveJobsList(cloudReactiveJobs, referenceDate, actorName);
    const personalResult = normalizePersonalJobsList(cloudPersonalJobs, referenceDate);

    const nextReports: PublicReactiveReport[] = [];
    const changedReports: PublicReactiveReport[] = [];
    for (const report of cloudPublicReports) {
      const res = normalizePublicReportForCurrentMonth(report, ctx);
      nextReports.push(res.report);
      if (res.changed) changedReports.push(res.report);
    }

    // 3. Persist ONLY modified documents back to Firestore
    const writeTasks: Promise<unknown>[] = [];

    if (assetResult.changedAssets.length > 0) {
      const changedPpmSchedules = extractPpmScheduleItems(assetResult.changedAssets).map((item) => ({
        ...item,
        orgId: cid,
      }));
      writeTasks.push(seedAssetsToCloud(assetResult.changedAssets, actorName, cid));
      if (changedPpmSchedules.length > 0) {
        writeTasks.push(seedPpmSchedulesToCloud(changedPpmSchedules, cid));
      }
    }

    if (calloutResult.changedCallouts.length > 0) {
      writeTasks.push(commitCalloutUpdatesToCloud(calloutResult.changedCallouts, cid));
    }

    if (reactiveResult.changedJobs.length > 0) {
      writeTasks.push(commitReactiveJobUpdatesToCloud(reactiveResult.changedJobs, cid));
    }

    if (changedReports.length > 0) {
      writeTasks.push(commitPublicReportUpdatesToCloud(changedReports, cid));
    }

    if (personalResult.changedJobs.length > 0) {
      writeTasks.push(seedPersonalJobsToCloud(personalResult.changedJobs, currentUser.uid, cid));
    }

    if (writeTasks.length > 0) {
      await Promise.all(writeTasks);
    }

    // 4. Sync scoped localStorage caches so switching to any company shows updated state immediately
    if (assetResult.assets.length > 0 && assetResult.changedAssets.length > 0) {
      saveAssetsToStorage(assetResult.assets, cid);
    }
    if (calloutResult.callouts.length > 0 && calloutResult.changedCallouts.length > 0) {
      saveCalloutsToStorage(calloutResult.callouts, cid);
    }
    if (reactiveResult.jobs.length > 0 && reactiveResult.changedJobs.length > 0) {
      saveLocalReactiveJobs(cid, reactiveResult.jobs);
    }
    if (nextReports.length > 0 && changedReports.length > 0) {
      saveLocalPublicReportsCache(cid, nextReports);
    }
    if (personalResult.jobs.length > 0 && personalResult.changedJobs.length > 0) {
      savePersonalJobsForUser(currentUser.uid, personalResult.jobs, cid);
    }

    const totalForCompany =
      assetResult.changedAssets.length +
      calloutResult.changedCallouts.length +
      reactiveResult.changedJobs.length +
      changedReports.length +
      personalResult.changedJobs.length;

    // 5. Log concise changelog audit entry if anything changed in this company
    if (totalForCompany > 0) {
      updatedCompanyIds.push(cid);
      const safeSuffix = cid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
      const changeEntry: SessionChangeLogEntry = {
        id: sanitizeDocId(`CHG-SYNC-PPM-${ctx.currentMonthId}-${safeSuffix}`),
        timestamp: referenceDate.toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        isoTimestamp: ctx.nowIso,
        userName: actorName,
        action: 'batch_edit',
        title: `Completed PPMs & Maintenance History (${janWindow.windowLabel})`,
        details: `Marked all scheduled PPMs complete for ${janWindow.windowLabel} and recorded ${assetResult.totalLogsAdded} entries in Maintenance History & Completion Logs across ${assetResult.changedAssets.length} assets (plus ${calloutResult.changedCallouts.length} callouts, ${reactiveResult.changedJobs.length} reactive jobs, ${personalResult.changedJobs.length} personal jobs synced).`,
        count: totalForCompany,
        orgId: cid,
      };
      await seedChangeLogsToCloud([changeEntry], cid).catch(() => {});
      const existingLogs = loadSessionChanges(cid);
      saveSessionChanges(
        [changeEntry, ...existingLogs.filter((l) => l.id !== changeEntry.id)],
        cid
      );
    }

    totalAssetsUpdated += assetResult.changedAssets.length;
    totalPpmLogsAdded += assetResult.totalLogsAdded;
    totalCalloutsUpdated += calloutResult.changedCallouts.length;
    totalReactiveJobsUpdated += reactiveResult.changedJobs.length;
    totalPublicReportsUpdated += changedReports.length;
    totalPersonalJobsUpdated += personalResult.changedJobs.length;

    summaries.push({
      companyId: cid,
      companyName: company.name,
      assetsUpdated: assetResult.changedAssets.length,
      ppmLogsAdded: assetResult.totalLogsAdded,
      calloutsUpdated: calloutResult.changedCallouts.length,
      reactiveJobsUpdated: reactiveResult.changedJobs.length,
      publicReportsUpdated: changedReports.length,
      personalJobsUpdated: personalResult.changedJobs.length,
      totalUpdated: totalForCompany,
    });
  }

  markAutoSyncedAllCompaniesStatus(referenceDate);

  return {
    monthId: ctx.currentMonthId,
    ppmWindowLabel: janWindow.windowLabel,
    companiesScanned: targetCompanies.length,
    companiesUpdated: updatedCompanyIds.length,
    totalAssetsUpdated,
    totalPpmLogsAdded,
    totalCalloutsUpdated,
    totalReactiveJobsUpdated,
    totalPublicReportsUpdated,
    totalPersonalJobsUpdated,
    updatedCompanyIds,
    summaries,
  };
}
