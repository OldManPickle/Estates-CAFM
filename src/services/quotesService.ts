import {
  deleteQuoteFromCloud,
  fetchCommercialVisibilitySettingsFromCloud,
  fetchQuotesFromCloud,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
  saveCommercialVisibilitySettingsToCloud,
  saveQuoteToCloud,
  updateQuoteDecisionInCloud,
} from '../firebase';
import type {
  CommercialVisibilitySettings,
  ContractorPortalSubmission,
  ContractorQuote,
  PurchaseOrderSourceType,
} from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';
import {
  buildCustomerCommercialCsv,
  calculateQuoteTotals,
  createDefaultCommercialVisibilitySettings,
  generateNextQuoteNumber,
} from '../utils/commercialQuotes';

export const QUOTES_STORAGE_KEY_BASE = 'estates_cafm_quotes_v1';
export const COMMERCIAL_VISIBILITY_STORAGE_KEY_BASE = 'estates_cafm_commercial_visibility_v1';

export function loadLocalQuotes(companyId?: string): ContractorQuote[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(QUOTES_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContractorQuote[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalQuotes(quotes: ContractorQuote[], companyId?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(scopedStorageKey(QUOTES_STORAGE_KEY_BASE, cid), JSON.stringify(quotes));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalCommercialVisibilitySettings(
  companyId?: string
): CommercialVisibilitySettings {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  try {
    if (typeof localStorage === 'undefined') {
      return createDefaultCommercialVisibilitySettings(cid);
    }
    const raw = localStorage.getItem(
      scopedStorageKey(COMMERCIAL_VISIBILITY_STORAGE_KEY_BASE, cid)
    );
    if (!raw) return createDefaultCommercialVisibilitySettings(cid);
    const parsed = JSON.parse(raw) as Partial<CommercialVisibilitySettings>;
    return {
      ...createDefaultCommercialVisibilitySettings(cid),
      ...parsed,
      orgId: cid,
    };
  } catch {
    return createDefaultCommercialVisibilitySettings(cid);
  }
}

export function saveLocalCommercialVisibilitySettings(
  settings: CommercialVisibilitySettings,
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || settings.orgId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(COMMERCIAL_VISIBILITY_STORAGE_KEY_BASE, cid),
      JSON.stringify({ ...settings, orgId: cid })
    );
  } catch {
    // ignore
  }
}

export async function fetchAllCompanyQuotesAndSettings(
  companyId?: string,
  actor?: import('../utils/rbac').RbacActorContext
): Promise<{
  quotes: ContractorQuote[];
  visibilitySettings: CommercialVisibilitySettings;
}> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const localQuotes = loadLocalQuotes(cid);
  const localSettings = loadLocalCommercialVisibilitySettings(cid);
  let resolvedQuotes = localQuotes;
  let resolvedSettings = localSettings;

  if (!isQuotaCooldownActive()) {
    try {
      const [cloudQuotes, cloudSettings] = await Promise.all([
        fetchQuotesFromCloud(cid),
        fetchCommercialVisibilitySettingsFromCloud(cid),
      ]);
      saveLocalQuotes(cloudQuotes, cid);
      resolvedQuotes = cloudQuotes;
      resolvedSettings = cloudSettings
        ? { ...createDefaultCommercialVisibilitySettings(cid), ...cloudSettings, orgId: cid }
        : localSettings;
      saveLocalCommercialVisibilitySettings(resolvedSettings, cid);
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    }
  }

  if (actor) {
    const { scopeQuotesForActor } = await import('../utils/rbac');
    resolvedQuotes = scopeQuotesForActor(resolvedQuotes, actor);
  }

  return { quotes: resolvedQuotes, visibilitySettings: resolvedSettings };
}

export async function upsertCompanyQuote(
  quote: ContractorQuote,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<ContractorQuote> {
  const cid = sanitizeCompanyId(options?.companyId || quote.orgId || getActiveCompanyId());
  const normalized: ContractorQuote = {
    ...quote,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };

  if (!options?.isDemoMode) {
    const existing = loadLocalQuotes(cid).filter((item) => item.id !== normalized.id);
    saveLocalQuotes([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveQuoteToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Quote cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

export async function recordQuoteCustomerDecision(
  quote: ContractorQuote,
  decision: {
    status: ContractorQuote['status'];
    customerDecisionBy: string;
    customerDecisionAt: string;
    customerDecisionNotes?: string;
    revisionRequestReason?: string;
    lockedAt?: string;
  },
  options?: { isDemoMode?: boolean; companyId?: string; isReadOnlyApprover?: boolean }
): Promise<ContractorQuote> {
  const cid = sanitizeCompanyId(options?.companyId || quote.orgId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const includeLockedAt = Boolean(decision.lockedAt && !options?.isReadOnlyApprover);
  const updated: ContractorQuote = {
    ...quote,
    orgId: cid,
    status: decision.status,
    customerDecisionBy: decision.customerDecisionBy.trim().slice(0, 128),
    customerDecisionAt: decision.customerDecisionAt,
    customerDecisionNotes: decision.customerDecisionNotes?.trim().slice(0, 1500) || undefined,
    revisionRequestReason: decision.revisionRequestReason?.trim().slice(0, 1500) || undefined,
    ...(includeLockedAt ? { lockedAt: decision.lockedAt } : {}),
    updatedAt: nowIso,
  };

  if (!options?.isDemoMode) {
    const existing = loadLocalQuotes(cid).filter((item) => item.id !== updated.id);
    saveLocalQuotes([updated, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await updateQuoteDecisionInCloud(
          updated.id,
          {
            status: updated.status,
            customerDecisionBy: updated.customerDecisionBy,
            customerDecisionAt: updated.customerDecisionAt,
            customerDecisionNotes: updated.customerDecisionNotes,
            revisionRequestReason: updated.revisionRequestReason,
            ...(includeLockedAt ? { lockedAt: updated.lockedAt } : {}),
            updatedAt: nowIso,
          },
          cid
        );
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Quote decision cloud sync warning:', err);
      }
    }
  }
  return updated;
}

export async function removeCompanyQuote(
  quoteId: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  if (!options?.isDemoMode) {
    const remaining = loadLocalQuotes(cid).filter((item) => item.id !== quoteId);
    saveLocalQuotes(remaining, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deleteQuoteFromCloud(quoteId, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Quote cloud delete warning:', err);
      }
    }
  }
}

export async function upsertCompanyCommercialVisibilitySettings(
  settings: CommercialVisibilitySettings,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<CommercialVisibilitySettings> {
  const cid = sanitizeCompanyId(options?.companyId || settings.orgId || getActiveCompanyId());
  const normalized: CommercialVisibilitySettings = {
    ...settings,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };

  if (!options?.isDemoMode) {
    saveLocalCommercialVisibilitySettings(normalized, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveCommercialVisibilitySettingsToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Commercial visibility settings cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

/**
 * Converts a Contractor Portal 'quote' submission into a structured, versioned ContractorQuote
 * linked cleanly to the target asset, callout, reactive job, PPM regime, and RFQ group.
 */
export function buildQuoteFromPortalSubmission(params: {
  submission: ContractorPortalSubmission;
  existingQuotes: ContractorQuote[];
  orgId: string;
  defaultClientMarkupPct?: number;
  title?: string;
}): ContractorQuote {
  const { submission, existingQuotes, orgId, defaultClientMarkupPct = 0 } = params;
  const nowIso = new Date().toISOString();

  const existingGroupQuotes = existingQuotes.filter(
    (q) =>
      (submission.quoteGroupId && q.quoteGroupId === submission.quoteGroupId) ||
      (submission.token &&
        q.magicLinkToken === submission.token &&
        q.contractorName.toLowerCase() === submission.contractorName.toLowerCase())
  );
  const latestInGroup = existingGroupQuotes.sort((a, b) => b.version - a.version)[0];
  const version = latestInGroup
    ? latestInGroup.version + 1
    : Math.max(1, submission.quoteVersion || 1);
  const quoteGroupId =
    latestInGroup?.quoteGroupId || submission.quoteGroupId || `QG-${submission.id}`;
  const quoteNumber = latestInGroup?.quoteNumber || generateNextQuoteNumber(existingQuotes);

  const rawLines =
    Array.isArray(submission.quoteLineItems) && submission.quoteLineItems.length > 0
      ? submission.quoteLineItems
      : [
          {
            id: `ql-${submission.id}-1`,
            description:
              params.title ||
              submission.notes?.slice(0, 120) ||
              `Contractor Quote — ${submission.contractorName}`,
            category: 'subcontractor' as const,
            quantity: 1,
            unitCost: Number(submission.quotedGrossAmount || 0) / 1.2,
            vatRate: 20 as const,
          },
        ];

  const retentionPercent = Number(submission.quoteRetentionPercent || 0);
  const totals = calculateQuoteTotals(rawLines, retentionPercent, defaultClientMarkupPct);

  const sourceType: PurchaseOrderSourceType = submission.calloutId
    ? 'callout'
    : submission.reactiveJobId
    ? 'reactive'
    : submission.ppmRegimeId
    ? 'ppm'
    : submission.assetId
    ? 'asset'
    : 'general';

  const defaultValidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const safeHttpOrShortUrl = (url?: string): string | undefined => {
    if (!url) return undefined;
    if (url.startsWith('data:') && url.length > 2048) return undefined;
    return url.slice(0, 2048);
  };

  return {
    id: `QT-${submission.id}`.slice(0, 128),
    orgId,
    quoteNumber,
    quoteGroupId,
    version,
    rfqGroupId: submission.rfqGroupId || latestInGroup?.rfqGroupId,
    title: (
      params.title ||
      latestInGroup?.title ||
      `${submission.assetCode ? `${submission.assetCode} — ` : ''}${submission.contractorName} Quote`
    ).slice(0, 200),
    scopeSummary: (submission.notes || latestInGroup?.scopeSummary)?.slice(0, 3000),
    status: 'submitted',
    sourceType,
    contractorId: submission.contractorId,
    contractorName: submission.contractorName.slice(0, 200),
    contractorEmail: submission.submittedByEmail?.slice(0, 200),
    assetId: submission.assetId,
    assetCode: submission.assetCode,
    building: submission.building,
    calloutId: submission.calloutId,
    calloutRef: submission.calloutRef,
    reactiveJobId: submission.reactiveJobId,
    reactiveJobRef: submission.reactiveJobRef,
    ppmRegimeId: submission.ppmRegimeId,
    ppmRegimeName: submission.ppmRegimeName,
    magicLinkToken: submission.token,
    sourceSubmissionId: submission.id,
    lineItems: rawLines,
    netAmount: totals.netAmount,
    vatAmount: totals.vatAmount,
    retentionPercent: retentionPercent > 0 ? retentionPercent : undefined,
    retentionAmount: totals.retentionAmount > 0 ? totals.retentionAmount : undefined,
    grossAmount: totals.grossAmount,
    clientNetAmount: totals.clientNetAmount,
    clientVatAmount: totals.clientVatAmount,
    clientGrossAmount: totals.clientGrossAmount,
    validUntil: submission.quoteValidUntil || defaultValidUntil,
    leadTime: (submission.quoteLeadTime || latestInGroup?.leadTime)?.slice(0, 120),
    warrantyPeriod: (submission.quoteWarrantyPeriod || latestInGroup?.warrantyPeriod)?.slice(0, 120),
    attachmentFileName: submission.fileName?.slice(0, 255),
    attachmentDownloadUrl: safeHttpOrShortUrl(submission.downloadUrl),
    ramsFileName: submission.ramsFileName?.slice(0, 255),
    ramsDownloadUrl: safeHttpOrShortUrl(submission.ramsDownloadUrl),
    submittedBy: `${submission.submittedByName} (Contractor Portal)`.slice(0, 128),
    submittedAt: submission.submittedAt || nowIso,
    updatedAt: nowIso,
  };
}

export function triggerCommercialCsvDownload(params: {
  quotes: ContractorQuote[];
  purchaseOrders: import('../types').PurchaseOrderRecord[];
  settings: CommercialVisibilitySettings;
  fileNamePrefix?: string;
}): void {
  const csv = buildCustomerCommercialCsv({
    quotes: params.quotes,
    purchaseOrders: params.purchaseOrders,
    visibility: params.settings,
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateTag = new Date().toISOString().slice(0, 10);
  link.download = `${params.fileNamePrefix || 'commercial_quotes_pos'}_${dateTag}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
