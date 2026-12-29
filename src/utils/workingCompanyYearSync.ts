import { collection, getDocs, limit, query } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { CompanyRecord } from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  COMPANIES_PATH,
  db,
  extractPpmScheduleItems,
  fetchAssetsFromCloud,
  fetchCalloutsFromCloud,
  fetchChangeLogsFromCloud,
  fetchComplianceDocumentsFromCloud,
  fetchContractorsFromCloud,
  fetchTeamMembersFromCloud,
  isFirestoreQuotaError,
  saveComplianceDocumentToCloud,
  seedAssetsToCloud,
  seedCalloutsToCloud,
  seedChangeLogsToCloud,
  seedContractorsToCloud,
  seedPpmSchedulesToCloud,
  seedTeamMembersToCloud,
} from '../firebase';
import {
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  sanitizeCompanyId,
} from './companyContext';
import {
  clearPurgedSentinel,
  loadStoredAssets,
  loadStoredContractors,
  saveAssetsToStorage,
  saveContractorsToStorage,
} from './storage';
import { loadCalloutsFromStorage, saveCalloutsToStorage } from './calloutStorage';
import {
  loadLocalReactiveJobs,
  saveLocalReactiveJobs,
  seedReactiveJobsBatchToCloud,
} from '../services/reactiveJobsService';
import {
  fetchAllCompanyPpmRegimes,
  loadLocalPpmRegimes,
  saveLocalPpmRegimes,
  upsertCompanyPpmRegime,
} from '../services/ppmRegimeService';
import {
  fetchAllCompanyCostCodes,
  fetchAllCompanyPurchaseOrders,
  loadLocalCostCodes,
  loadLocalPurchaseOrders,
  saveLocalCostCodes,
  saveLocalPurchaseOrders,
  upsertCompanyCostCode,
  upsertCompanyPurchaseOrder,
} from '../services/jobCostingService';
import {
  loadLocalComplianceDocuments,
  saveLocalComplianceDocuments,
} from '../services/documentVaultService';
import { loadSessionChanges, saveSessionChanges } from '../data/appChanges';
import { saveTeamMembersToStorage, loadStoredTeamMembers } from './userAuth';
import { clearAllClientDataCache } from './clientDataCache';
import { buildWorkingYearEnrichmentForCompany } from './workingCompanyYearData';
import { publishJamCollegeLiveShowcase } from '../services/jamDemoShowcaseService';

const WORKING_YEAR_SYNC_SENTINEL_PREFIX = 'estates_cafm_working_year_all_companies_v1_';

export function getWorkingYearSyncSentinelKey(referenceDate: Date = new Date()): string {
  return `${WORKING_YEAR_SYNC_SENTINEL_PREFIX}${referenceDate.getFullYear()}`;
}

export function hasAutoSyncedWorkingYearAllCompanies(referenceDate: Date = new Date()): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(getWorkingYearSyncSentinelKey(referenceDate)) === 'true';
  } catch {
    return false;
  }
}

export function markAutoSyncedWorkingYearAllCompanies(referenceDate: Date = new Date()): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getWorkingYearSyncSentinelKey(referenceDate), 'true');
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchReactiveJobsOnce(companyId: string): Promise<ReactiveBreakdownJob[]> {
  const cid = sanitizeCompanyId(companyId);
  const snap = await getDocs(
    query(collection(db, 'tenants', cid, 'reactive_jobs'), limit(400))
  );
  const items: ReactiveBreakdownJob[] = [];
  snap.forEach((docSnap) => {
    items.push(docSnap.data() as ReactiveBreakdownJob);
  });
  return items;
}

export interface WorkingCompanyYearCompanySummary {
  companyId: string;
  companyName: string;
  usersAdded: number;
  contractorsUpdated: number;
  assetsUpdated: number;
  ppmLogsAdded: number;
  ppmRegimesAdded: number;
  calloutsAdded: number;
  reactiveJobsAdded: number;
  purchaseOrdersAdded: number;
  documentsAdded: number;
  changeLogsAdded: number;
  totalWrites: number;
}

export interface AllCompaniesWorkingYearSyncResult {
  year: number;
  companiesScanned: number;
  companiesUpdated: number;
  totalUsersAdded: number;
  totalContractorsUpdated: number;
  totalAssetsUpdated: number;
  totalPpmLogsAdded: number;
  totalPpmRegimesAdded: number;
  totalCalloutsAdded: number;
  totalReactiveJobsAdded: number;
  totalPurchaseOrdersAdded: number;
  totalDocumentsAdded: number;
  totalChangeLogsAdded: number;
  updatedCompanyIds: string[];
  summaries: WorkingCompanyYearCompanySummary[];
}

/**
 * Synchronizes EVERY active company in Firestore (JAM College + all tenant companies in `/companies`)
 * so each workspace represents a live, full-year working estates operation for the current year:
 * - Preserves all existing custom users, PINs, assets, callouts, jobs, POs, and documents.
 * - Enriches missing users, contractor contracts, grouped Asset 360 lifecycle fields, Jan-to-present
 *   PPM history & active current-month schedule, multi-frequency regimes, year-round call-outs &
 *   reactive jobs, UK cost codes & POs, compliance certificates, and company-isolated change logs.
 * - Quota-safe & 100% idempotent: commits only new/changed documents.
 */
export async function syncAllCompaniesWorkingYear(params: {
  currentUser: User;
  actorIdentity: string;
  companies?: CompanyRecord[];
  referenceDate?: Date;
  onProgress?: (companyName: string, index: number, total: number) => void;
}): Promise<AllCompaniesWorkingYearSyncResult> {
  const {
    currentUser,
    actorIdentity,
    companies: initialCompanies = [],
    referenceDate = new Date(),
    onProgress,
  } = params;

  const year = referenceDate.getFullYear();
  const actorName = (actorIdentity || currentUser.displayName || currentUser.email || 'Estates Team')
    .trim()
    .slice(0, 128);

  // Build authoritative company list across Firestore + default company
  const companyMap = new Map<string, CompanyRecord>();
  for (const c of initialCompanies) {
    if (c?.id) companyMap.set(sanitizeCompanyId(c.id), c);
  }

  try {
    const snap = await getDocs(query(collection(db, COMPANIES_PATH), limit(100)));
    snap.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (data?.id) {
        companyMap.set(sanitizeCompanyId(data.id), data);
      }
    });
  } catch (err) {
    if (isFirestoreQuotaError(err)) throw err;
    console.warn('Could not list companies collection during full-year working sync:', err);
  }

  if (!companyMap.has(DEFAULT_COMPANY_ID)) {
    const nowIso = referenceDate.toISOString();
    companyMap.set(DEFAULT_COMPANY_ID, {
      id: DEFAULT_COMPANY_ID,
      name: DEFAULT_COMPANY_NAME,
      code: DEFAULT_COMPANY_CODE,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const targetCompanies = Array.from(companyMap.values()).filter((c) => c.status !== 'suspended');
  const summaries: WorkingCompanyYearCompanySummary[] = [];
  const updatedCompanyIds: string[] = [];

  let totalUsersAdded = 0;
  let totalContractorsUpdated = 0;
  let totalAssetsUpdated = 0;
  let totalPpmLogsAdded = 0;
  let totalPpmRegimesAdded = 0;
  let totalCalloutsAdded = 0;
  let totalReactiveJobsAdded = 0;
  let totalPurchaseOrdersAdded = 0;
  let totalDocumentsAdded = 0;
  let totalChangeLogsAdded = 0;

  for (let i = 0; i < targetCompanies.length; i++) {
    const company = targetCompanies[i];
    const cid = sanitizeCompanyId(company.id);
    onProgress?.(company.name, i + 1, targetCompanies.length);

    // 1. Fetch existing collections for this company in parallel
    const [
      existingUsers,
      existingContractors,
      existingAssets,
      existingCallouts,
      existingReactiveJobs,
      existingPpmRegimes,
      existingPurchaseOrders,
      existingCostCodes,
      existingDocuments,
      existingChangeLogs,
    ] = await Promise.all([
      fetchTeamMembersFromCloud(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadStoredTeamMembers(cid);
      }),
      fetchContractorsFromCloud(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadStoredContractors(cid);
      }),
      fetchAssetsFromCloud(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadStoredAssets(cid);
      }),
      fetchCalloutsFromCloud(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadCalloutsFromStorage(cid);
      }),
      fetchReactiveJobsOnce(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadLocalReactiveJobs(cid);
      }),
      fetchAllCompanyPpmRegimes(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadLocalPpmRegimes(cid);
      }),
      fetchAllCompanyPurchaseOrders(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadLocalPurchaseOrders(cid);
      }),
      fetchAllCompanyCostCodes(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadLocalCostCodes(cid);
      }),
      fetchComplianceDocumentsFromCloud(cid).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadLocalComplianceDocuments(cid);
      }),
      fetchChangeLogsFromCloud(cid, 150).catch((err) => {
        if (isFirestoreQuotaError(err)) throw err;
        return loadSessionChanges(cid);
      }),
    ]);

    // 2. Compute pure, idempotent full-year working enrichment
    const enriched = buildWorkingYearEnrichmentForCompany({
      company,
      existingUsers,
      existingContractors,
      existingAssets,
      existingCallouts,
      existingReactiveJobs,
      existingPpmRegimes,
      existingPurchaseOrders,
      existingCostCodes,
      existingDocuments,
      existingChangeLogs,
      referenceDate,
    });

    // 3. Persist ONLY new/modified documents to Firestore
    const writeTasks: Promise<unknown>[] = [];

    if (enriched.addedUsers.length > 0) {
      writeTasks.push(seedTeamMembersToCloud(enriched.addedUsers, cid));
    }

    if (enriched.changedContractors.length > 0) {
      writeTasks.push(seedContractorsToCloud(enriched.changedContractors, actorName, cid));
    }

    if (enriched.changedAssets.length > 0) {
      const changedSchedules = extractPpmScheduleItems(enriched.changedAssets).map((item) => ({
        ...item,
        orgId: cid,
      }));
      writeTasks.push(seedAssetsToCloud(enriched.changedAssets, actorName, cid));
      if (changedSchedules.length > 0) {
        writeTasks.push(seedPpmSchedulesToCloud(changedSchedules, cid));
      }
    }

    if (enriched.addedCallouts.length > 0) {
      writeTasks.push(seedCalloutsToCloud(enriched.addedCallouts, actorName, cid));
    }

    if (enriched.addedReactiveJobs.length > 0) {
      writeTasks.push(seedReactiveJobsBatchToCloud(cid, enriched.addedReactiveJobs));
    }

    if (enriched.addedPpmRegimes.length > 0) {
      writeTasks.push(
        Promise.all(
          enriched.addedPpmRegimes.map((reg) =>
            upsertCompanyPpmRegime(reg, { companyId: cid }).catch(() => {})
          )
        )
      );
    }

    if (enriched.addedCostCodes.length > 0) {
      writeTasks.push(
        Promise.all(
          enriched.addedCostCodes.map((cc) =>
            upsertCompanyCostCode(cc, { companyId: cid }).catch(() => {})
          )
        )
      );
    }

    if (enriched.addedPurchaseOrders.length > 0) {
      writeTasks.push(
        Promise.all(
          enriched.addedPurchaseOrders.map((po) =>
            upsertCompanyPurchaseOrder(po, { companyId: cid }).catch(() => {})
          )
        )
      );
    }

    if (enriched.addedDocuments.length > 0) {
      writeTasks.push(
        Promise.all(
          enriched.addedDocuments.map((d) => saveComplianceDocumentToCloud(d, cid).catch(() => {}))
        )
      );
    }

    if (enriched.addedChangeLogs.length > 0) {
      writeTasks.push(seedChangeLogsToCloud(enriched.addedChangeLogs, cid).catch(() => {}));
    }

    if (writeTasks.length > 0) {
      await Promise.all(writeTasks);
    }

    // 4. Sync scoped localStorage caches immediately so switching to any company renders instantaneously
    clearPurgedSentinel(cid);
    if (enriched.users.length > 0) saveTeamMembersToStorage(enriched.users, cid);
    if (enriched.contractors.length > 0) saveContractorsToStorage(enriched.contractors, cid);
    if (enriched.assets.length > 0) saveAssetsToStorage(enriched.assets, cid);
    if (enriched.callouts.length > 0) saveCalloutsToStorage(enriched.callouts, cid);
    if (enriched.reactiveJobs.length > 0) saveLocalReactiveJobs(cid, enriched.reactiveJobs);
    if (enriched.ppmRegimes.length > 0) saveLocalPpmRegimes(enriched.ppmRegimes, cid);
    if (enriched.costCodes.length > 0) saveLocalCostCodes(enriched.costCodes, cid);
    if (enriched.purchaseOrders.length > 0) saveLocalPurchaseOrders(enriched.purchaseOrders, cid);
    if (enriched.documents.length > 0) saveLocalComplianceDocuments(enriched.documents, cid);
    if (enriched.changeLogs.length > 0) saveSessionChanges(enriched.changeLogs, cid);

    // 5. Mirror JAM College live public showcase when default company updates
    if (cid === DEFAULT_COMPANY_ID && enriched.assets.length > 0) {
      await publishJamCollegeLiveShowcase({
        assets: enriched.assets,
        contractors: enriched.contractors,
        callouts: enriched.callouts,
        changeLogs: enriched.changeLogs,
      }).catch(() => {});
    }

    const totalWrites =
      enriched.addedUsers.length +
      enriched.changedContractors.length +
      enriched.changedAssets.length +
      enriched.addedPpmRegimes.length +
      enriched.addedCallouts.length +
      enriched.addedReactiveJobs.length +
      enriched.addedCostCodes.length +
      enriched.addedPurchaseOrders.length +
      enriched.addedDocuments.length +
      enriched.addedChangeLogs.length;

    if (totalWrites > 0) {
      updatedCompanyIds.push(cid);
    }

    totalUsersAdded += enriched.addedUsers.length;
    totalContractorsUpdated += enriched.changedContractors.length;
    totalAssetsUpdated += enriched.changedAssets.length;
    totalPpmLogsAdded += enriched.ppmLogsAdded;
    totalPpmRegimesAdded += enriched.addedPpmRegimes.length;
    totalCalloutsAdded += enriched.addedCallouts.length;
    totalReactiveJobsAdded += enriched.addedReactiveJobs.length;
    totalPurchaseOrdersAdded += enriched.addedPurchaseOrders.length;
    totalDocumentsAdded += enriched.addedDocuments.length;
    totalChangeLogsAdded += enriched.addedChangeLogs.length;

    summaries.push({
      companyId: cid,
      companyName: company.name,
      usersAdded: enriched.addedUsers.length,
      contractorsUpdated: enriched.changedContractors.length,
      assetsUpdated: enriched.changedAssets.length,
      ppmLogsAdded: enriched.ppmLogsAdded,
      ppmRegimesAdded: enriched.addedPpmRegimes.length,
      calloutsAdded: enriched.addedCallouts.length,
      reactiveJobsAdded: enriched.addedReactiveJobs.length,
      purchaseOrdersAdded: enriched.addedPurchaseOrders.length,
      documentsAdded: enriched.addedDocuments.length,
      changeLogsAdded: enriched.addedChangeLogs.length,
      totalWrites,
    });
  }

  clearAllClientDataCache();
  markAutoSyncedWorkingYearAllCompanies(referenceDate);

  return {
    year,
    companiesScanned: targetCompanies.length,
    companiesUpdated: updatedCompanyIds.length,
    totalUsersAdded,
    totalContractorsUpdated,
    totalAssetsUpdated,
    totalPpmLogsAdded,
    totalPpmRegimesAdded,
    totalCalloutsAdded,
    totalReactiveJobsAdded,
    totalPurchaseOrdersAdded,
    totalDocumentsAdded,
    totalChangeLogsAdded,
    updatedCompanyIds,
    summaries,
  };
}
