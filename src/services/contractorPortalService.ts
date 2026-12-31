import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  createPublicContractorSubmission,
  deleteContractorLinkFromCloud,
  fetchContractorLinksFromCloud,
  fetchContractorSubmissionsFromCloud,
  fetchPublicContractorMagicLink,
  fetchPublicContractorSubmissionsForToken,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
  saveContractorLinkToCloud,
  saveContractorSubmissionReviewToCloud,
  storage,
} from '../firebase';
import type {
  ComplianceDocument,
  ContractorLinkScopeType,
  ContractorMagicLink,
  ContractorPortalSubmission,
  ContractorSubmissionType,
  DocumentCategory,
} from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';
import {
  MAX_LOCAL_FALLBACK_DATA_URL_BYTES,
  sanitizeStorageFileName,
  validateDocumentFile,
} from './documentVaultService';
import { formatGbp } from './jobCostingService';
import {
  CONTRACTOR_TOKEN_REGEX,
  isValidContractorTokenFormat,
  parseContractorPortalRouteFromLocation,
  type ContractorPortalRouteParams,
} from '../utils/routeParsers';

export {
  CONTRACTOR_TOKEN_REGEX,
  isValidContractorTokenFormat,
  parseContractorPortalRouteFromLocation,
  type ContractorPortalRouteParams,
};

export const CONTRACTOR_LINKS_STORAGE_KEY_BASE = 'estates_cafm_contractor_links_v1';
export const CONTRACTOR_SUBMISSIONS_STORAGE_KEY_BASE = 'estates_cafm_contractor_submissions_v1';
// Shared local lookup cache so public magic links opened in a new tab work seamlessly in Demo / local preview mode
export const PUBLIC_CONTRACTOR_LINK_CACHE_KEY = 'estates_cafm_public_contractor_links_cache_v1';
export const PUBLIC_CONTRACTOR_SUBS_CACHE_KEY = 'estates_cafm_public_contractor_subs_cache_v1';

export const LINK_EXPIRY_PRESET_DAYS = [7, 14, 30, 60] as const;

export const SCOPE_TYPE_LABELS: Record<ContractorLinkScopeType, string> = {
  rfq_quote: 'Request for Quote (RFQ)',
  purchase_order: 'Purchase Order & Invoicing',
  callout: 'Contractor Callout & Attendance',
  compliance_renewal: 'Annual Compliance & Insurance Renewal',
  ppm: 'SFG20 PPM Schedule & Sign-Off',
};

export const SUBMISSION_TYPE_LABELS: Record<ContractorSubmissionType, string> = {
  attendance_eta: 'Attendance & ETA Update',
  quote: 'Contractor Quote / Estimate',
  certificate: 'Certificate / RAMS / Service Sheet',
  invoice: 'Final Invoice / Account',
  ppm_completion: 'PPM Checklist & Completion Sign-Off',
};

export function generateContractorMagicToken(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const length = 24;
  let randomPart = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      randomPart += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      randomPart += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `c_${randomPart}`;
}

export function getDefaultAllowedSubmissions(
  scopeType: ContractorLinkScopeType
): ContractorSubmissionType[] {
  if (scopeType === 'compliance_renewal') {
    return ['certificate'];
  }
  if (scopeType === 'rfq_quote') {
    return ['quote', 'certificate'];
  }
  if (scopeType === 'ppm') {
    return ['ppm_completion', 'certificate', 'attendance_eta'];
  }
  return ['attendance_eta', 'quote', 'certificate', 'invoice'];
}

export function buildContractorPortalUrl(token: string, origin?: string): string {
  const baseOrigin =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://estatescafm.com');
  return `${baseOrigin.replace(/\/+$/, '')}/?contractor=${encodeURIComponent(token)}`;
}


export interface ContractorLinkStatusInfo {
  effectiveStatus: 'active' | 'expired' | 'revoked';
  daysRemaining: number;
  isUsable: boolean;
}

export function getContractorLinkEffectiveStatus(
  link: Pick<ContractorMagicLink, 'status' | 'expiresAt'>,
  referenceDate: Date = new Date()
): ContractorLinkStatusInfo {
  if (link.status === 'revoked') {
    return { effectiveStatus: 'revoked', daysRemaining: 0, isUsable: false };
  }
  const expiryMs = Date.parse(link.expiresAt);
  if (!Number.isFinite(expiryMs)) {
    return { effectiveStatus: 'expired', daysRemaining: 0, isUsable: false };
  }
  const diffMs = expiryMs - referenceDate.getTime();
  if (diffMs <= 0) {
    return { effectiveStatus: 'expired', daysRemaining: 0, isUsable: false };
  }
  const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return { effectiveStatus: 'active', daysRemaining, isUsable: true };
}

export function createExpiryIso(daysFromNow: number, fromDate: Date = new Date()): string {
  const safeDays = Math.max(1, Math.min(180, Math.round(daysFromNow)));
  const d = new Date(fromDate.getTime() + safeDays * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

export function buildContractorEmailDraft(
  link: ContractorMagicLink,
  portalUrl: string
): { subject: string; body: string; mailtoHref: string } {
  const refTag = link.poNumber || link.calloutRef || SCOPE_TYPE_LABELS[link.scopeType];
  const subject = `[${link.companyName}] ${refTag} — ${link.title} (Contractor Upload Link)`;
  const expiryDateStr = (link.expiresAt || '').slice(0, 10);
  const lines = [
    `Hello ${link.contractorName},`,
    '',
    `${link.companyName} has shared a secure contractor portal link for:`,
    `• Reference: ${refTag}`,
    `• Scope: ${link.title}`,
    ...(link.building ? [`• Site / Building: ${link.building}${link.location ? ` (${link.location})` : ''}`] : []),
    ...(link.assetCode ? [`• Asset: ${link.assetCode}${link.assetDescription ? ` — ${link.assetDescription}` : ''}`] : []),
    ...(typeof link.poGrossAmount === 'number' && link.poGrossAmount > 0
      ? [`• Approved PO Value (inc. VAT): ${formatGbp(link.poGrossAmount)}`]
      : []),
    ...(link.instructions ? ['', `Notes / Access Instructions: ${link.instructions}`] : []),
    '',
    'No login or password is required. Use the link below to confirm attendance/ETA and upload quotes, statutory certificates, RAMS, service sheets, or final invoices directly:',
    portalUrl,
    '',
    `This secure link expires on ${expiryDateStr}.`,
    '',
    `Thank you,`,
    `${link.createdBy} — ${link.companyName}`,
  ];
  const body = lines.join('\n');
  const to = encodeURIComponent(link.contractorEmail || '');
  const mailtoHref = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailtoHref };
}

/**
 * Converts an accepted contractor submission with an uploaded file into a ComplianceDocument
 * ready to be filed into the tenant's Certificate & Document Vault.
 */
export function buildComplianceDocumentFromSubmission(
  submission: ContractorPortalSubmission,
  reviewedBy: string
): ComplianceDocument | null {
  if (!submission.fileName) return null;
  const nowIso = new Date().toISOString();

  let category: DocumentCategory = submission.documentCategory || 'service_sheet';
  if (submission.submissionType === 'quote') category = 'contractor_quote';
  else if (submission.submissionType === 'invoice') category = 'invoice';

  const entityType = submission.purchaseOrderId
    ? 'purchase_order'
    : submission.assetId
    ? 'asset'
    : submission.calloutId
    ? 'callout'
    : 'contractor';

  const entityId =
    submission.purchaseOrderId ||
    submission.assetId ||
    submission.calloutId ||
    submission.contractorId ||
    submission.token;

  const titlePrefix =
    submission.submissionType === 'invoice'
      ? `Invoice ${submission.invoiceNumber || ''} — `
      : submission.submissionType === 'quote'
      ? 'Contractor Quote — '
      : submission.certificateType
      ? `${submission.certificateType} — `
      : '';

  const safeDownloadUrl =
    submission.downloadUrl && !(submission.downloadUrl.startsWith('data:') && submission.downloadUrl.length > 2048)
      ? submission.downloadUrl.slice(0, 2048)
      : '';

  return {
    id: `DOC-CP-${submission.id}`.slice(0, 128),
    orgId: submission.orgId,
    entityType,
    entityId,
    assetId: submission.assetId,
    assetCode: submission.assetCode,
    building: submission.building,
    contractorId: submission.contractorId,
    contractorName: submission.contractorName?.slice(0, 256),
    category,
    title: `${titlePrefix}${submission.contractorName}${submission.poNumber ? ` (${submission.poNumber})` : submission.calloutRef ? ` (${submission.calloutRef})` : ''}`.slice(0, 195),
    certificateType: (
      submission.certificateType ||
      (submission.submissionType === 'invoice'
        ? 'Contractor Invoice / Job Costing'
        : submission.submissionType === 'quote'
        ? 'Contractor Quote / Remedial Estimate'
        : 'PPM Service Sheet / Engineer Job Report')
    ).slice(0, 128),
    certificateNumber: (
      submission.submissionType === 'invoice'
        ? submission.invoiceNumber || submission.certificateNumber
        : submission.certificateNumber || submission.invoiceNumber
    )?.slice(0, 64),
    issuedDate: submission.issuedDate || submission.invoiceDate || nowIso.slice(0, 10),
    expiryDate: submission.expiryDate,
    outcome: ((submission.outcome as string) === 'Remedial Required' ? 'Advisory' : submission.outcome) || 'N/A',
    storagePath: (
      submission.storagePath ||
      `contractor_portal/${submission.orgId}/${submission.token}/${submission.fileName}`
    ).slice(0, 512),
    downloadUrl: safeDownloadUrl,
    fileName: submission.fileName.slice(0, 200),
    contentType: (
      ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(submission.contentType || '')
        ? submission.contentType
        : 'application/pdf'
    ) as ComplianceDocument['contentType'],
    fileSizeBytes: Math.max(0, Math.min(15728640, submission.fileSizeBytes || 0)),
    notes: `Submitted via Contractor Portal by ${submission.submittedByName} and approved by ${reviewedBy}.${submission.notes ? ` ${submission.notes}` : ''}`.slice(0, 1000),
    uploadedBy: `${submission.submittedByName} (Approved by ${reviewedBy})`.slice(0, 128),
    uploadedAt: submission.submittedAt || nowIso,
    updatedAt: nowIso,
    isLocalFallback: submission.isLocalFallback,
  };
}

/**
 * Converts an attached RAMS PDF on a Contractor Portal quote/certificate submission
 * into a ComplianceDocument filed in the tenant's Compliance Vault.
 */
export function buildRamsDocumentFromSubmission(
  submission: ContractorPortalSubmission,
  reviewedBy: string
): ComplianceDocument | null {
  if (!submission.ramsFileName) return null;
  const nowIso = new Date().toISOString();
  const safeRamsUrl =
    submission.ramsDownloadUrl &&
    !(submission.ramsDownloadUrl.startsWith('data:') && submission.ramsDownloadUrl.length > 2048)
      ? submission.ramsDownloadUrl.slice(0, 2048)
      : '';
  const entityType = submission.purchaseOrderId
    ? 'purchase_order'
    : submission.assetId
    ? 'asset'
    : submission.calloutId
    ? 'callout'
    : 'contractor';
  const entityId =
    submission.purchaseOrderId ||
    submission.assetId ||
    submission.calloutId ||
    submission.contractorId ||
    submission.token;

  return {
    id: `DOC-RAMS-${submission.id}`.slice(0, 128),
    orgId: submission.orgId,
    entityType,
    entityId,
    assetId: submission.assetId,
    assetCode: submission.assetCode,
    building: submission.building,
    contractorId: submission.contractorId,
    contractorName: submission.contractorName?.slice(0, 256),
    category: 'rams',
    title: `RAMS — ${submission.contractorName}${submission.calloutRef ? ` (${submission.calloutRef})` : ''}`.slice(0, 195),
    certificateType: 'Risk Assessment & Method Statement (RAMS)',
    issuedDate: nowIso.slice(0, 10),
    outcome: 'Pass',
    storagePath: (
      submission.ramsStoragePath ||
      `contractor_portal/${submission.orgId}/${submission.token}/${submission.ramsFileName}`
    ).slice(0, 512),
    downloadUrl: safeRamsUrl,
    fileName: submission.ramsFileName.slice(0, 200),
    contentType: 'application/pdf',
    fileSizeBytes: 0,
    notes: `RAMS attached by ${submission.submittedByName} via Contractor Portal and filed by ${reviewedBy}.`.slice(0, 1000),
    uploadedBy: `${submission.submittedByName} (Approved by ${reviewedBy})`.slice(0, 128),
    uploadedAt: submission.submittedAt || nowIso,
    updatedAt: nowIso,
    isLocalFallback: submission.isLocalFallback,
  };
}

// ============================================================================
// LocalStorage + Shared Public Cache Helpers (enables Demo Mode & Instant Preview)
// ============================================================================
function readPublicLinkCache(): Record<string, ContractorMagicLink> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PUBLIC_CONTRACTOR_LINK_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePublicLinkCache(map: Record<string, ContractorMagicLink>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PUBLIC_CONTRACTOR_LINK_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function registerPublicContractorLinksInLocalCache(links: ContractorMagicLink[]): void {
  const existing = readPublicLinkCache();
  for (const link of links) {
    existing[link.token] = link;
  }
  writePublicLinkCache(existing);
}

function readPublicSubsCache(): Record<string, ContractorPortalSubmission[]> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PUBLIC_CONTRACTOR_SUBS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePublicSubsCache(map: Record<string, ContractorPortalSubmission[]>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PUBLIC_CONTRACTOR_SUBS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function registerPublicSubmissionsInLocalCache(
  submissions: ContractorPortalSubmission[]
): void {
  const map = readPublicSubsCache();
  for (const sub of submissions) {
    const list = map[sub.token] || [];
    map[sub.token] = [sub, ...list.filter((item) => item.id !== sub.id)];
  }
  writePublicSubsCache(map);
}

export function loadLocalContractorLinks(companyId?: string): ContractorMagicLink[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(CONTRACTOR_LINKS_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContractorMagicLink[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalContractorLinks(
  links: ContractorMagicLink[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(CONTRACTOR_LINKS_STORAGE_KEY_BASE, cid),
      JSON.stringify(links)
    );
    registerPublicContractorLinksInLocalCache(links);
  } catch {
    // ignore
  }
}

export function loadLocalContractorSubmissions(companyId?: string): ContractorPortalSubmission[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(
      scopedStorageKey(CONTRACTOR_SUBMISSIONS_STORAGE_KEY_BASE, cid)
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContractorPortalSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalContractorSubmissions(
  submissions: ContractorPortalSubmission[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(CONTRACTOR_SUBMISSIONS_STORAGE_KEY_BASE, cid),
      JSON.stringify(submissions)
    );
    registerPublicSubmissionsInLocalCache(submissions);
  } catch {
    // ignore
  }
}

// ============================================================================
// Public Zero-Login Contractor Portal Operations
// ============================================================================
export async function resolveContractorMagicLink(
  token: string
): Promise<{ link: ContractorMagicLink | null; submissions: ContractorPortalSubmission[] }> {
  if (!isValidContractorTokenFormat(token)) {
    return { link: null, submissions: [] };
  }

  // Try live Firestore first, fall back cleanly to local public cache (for JAM College demo / offline preview)
  let link: ContractorMagicLink | null = null;
  let submissions: ContractorPortalSubmission[] = [];

  if (!isQuotaCooldownActive()) {
    try {
      link = await fetchPublicContractorMagicLink(token);
      if (link) {
        submissions = await fetchPublicContractorSubmissionsForToken(token);
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    }
  }

  const cachedLinks = readPublicLinkCache();
  if (!link && cachedLinks[token]) {
    link = cachedLinks[token];
  }

  const cachedSubs = readPublicSubsCache()[token] || [];
  if (cachedSubs.length > 0) {
    const merged = new Map<string, ContractorPortalSubmission>();
    for (const s of cachedSubs) merged.set(s.id, s);
    for (const s of submissions) {
      const prev = merged.get(s.id);
      if (!prev || (s.updatedAt || '') >= (prev.updatedAt || '')) {
        merged.set(s.id, s);
      }
    }
    submissions = Array.from(merged.values()).sort((a, b) =>
      (b.submittedAt || '').localeCompare(a.submittedAt || '')
    );
  }

  return { link, submissions };
}

async function readSmallFileAsDataUrl(file: File): Promise<string> {
  if (file.size > MAX_LOCAL_FALLBACK_DATA_URL_BYTES || typeof FileReader === 'undefined') {
    return '';
  }
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  });
}

export async function uploadContractorPortalFile(params: {
  file: File;
  orgId: string;
  token: string;
  submissionId: string;
  isDemoOrg?: boolean;
}): Promise<{
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  storagePath: string;
  downloadUrl: string;
  isLocalFallback: boolean;
}> {
  const validation = validateDocumentFile(params.file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Unsupported file format or size.');
  }

  const cid = sanitizeCompanyId(params.orgId);
  const safeFile = sanitizeStorageFileName(params.file.name);
  const storagePath = `contractor_portal/${cid}/${params.token}/${params.submissionId}_${safeFile}`;

  if (!params.isDemoOrg) {
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, params.file, {
        contentType: params.file.type || 'application/pdf',
      });
      const downloadUrl = await getDownloadURL(storageRef);
      return {
        fileName: params.file.name,
        contentType: params.file.type || 'application/pdf',
        fileSizeBytes: params.file.size,
        storagePath,
        downloadUrl,
        isLocalFallback: false,
      };
    } catch (err) {
      console.warn('Contractor portal storage upload fell back to local preview:', err);
    }
  }

  const fallbackDataUrl = await readSmallFileAsDataUrl(params.file);
  return {
    fileName: params.file.name,
    contentType: params.file.type || 'application/pdf',
    fileSizeBytes: params.file.size,
    storagePath,
    downloadUrl: fallbackDataUrl,
    isLocalFallback: true,
  };
}

export async function submitToContractorMagicLink(
  link: ContractorMagicLink,
  submission: ContractorPortalSubmission
): Promise<ContractorPortalSubmission> {
  const normalized: ContractorPortalSubmission = {
    ...submission,
    token: link.token,
    orgId: link.orgId,
    scopeType: link.scopeType,
    reviewStatus: 'pending_review',
    updatedAt: new Date().toISOString(),
  };

  // Always cache locally so same-browser demo & preview reflect instantly
  registerPublicSubmissionsInLocalCache([normalized]);

  const isDemoOrg = link.orgId === 'demo-jam-college';
  if (!isDemoOrg && !isQuotaCooldownActive()) {
    const cloudSafe: ContractorPortalSubmission = {
      ...normalized,
      downloadUrl:
        normalized.downloadUrl && normalized.downloadUrl.length > 2048
          ? ''
          : normalized.downloadUrl,
      ramsDownloadUrl:
        normalized.ramsDownloadUrl && normalized.ramsDownloadUrl.length > 2048
          ? ''
          : normalized.ramsDownloadUrl,
    };
    try {
      await createPublicContractorSubmission(cloudSafe);
    } catch (err) {
      if (isFirestoreQuotaError(err)) markQuotaExceededNow();
      console.warn('Cloud contractor submission write warning:', err);
    }
  }

  return normalized;
}

// ============================================================================
// Estates Staff Persistence Operations
// ============================================================================
export async function fetchAllCompanyContractorLinksAndSubmissions(
  companyId?: string
): Promise<{
  links: ContractorMagicLink[];
  submissions: ContractorPortalSubmission[];
}> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const localLinks = loadLocalContractorLinks(cid);
  const localSubs = loadLocalContractorSubmissions(cid);

  if (isQuotaCooldownActive()) {
    return { links: localLinks, submissions: localSubs };
  }

  try {
    const cloudLinks = await fetchContractorLinksFromCloud(cid);
    const cloudSubs = await fetchContractorSubmissionsFromCloud(cloudLinks, cid);
    saveLocalContractorLinks(cloudLinks, cid);
    saveLocalContractorSubmissions(cloudSubs, cid);
    return { links: cloudLinks, submissions: cloudSubs };
  } catch (err) {
    if (isFirestoreQuotaError(err)) markQuotaExceededNow();
    return { links: localLinks, submissions: localSubs };
  }
}

export async function upsertCompanyContractorLink(
  link: ContractorMagicLink,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<ContractorMagicLink> {
  const cid = sanitizeCompanyId(options?.companyId || link.orgId || getActiveCompanyId());
  const normalized: ContractorMagicLink = {
    ...link,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };

  // Always register in public local cache so previewing the magic link in a new tab works in Demo Mode too!
  registerPublicContractorLinksInLocalCache([normalized]);

  if (!options?.isDemoMode) {
    const existing = loadLocalContractorLinks(cid).filter((item) => item.token !== normalized.token);
    saveLocalContractorLinks([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveContractorLinkToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Contractor link cloud sync warning:', err);
      }
    }
  }
  return normalized;
}

export async function removeCompanyContractorLink(
  token: string,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const cid = sanitizeCompanyId(options?.companyId || getActiveCompanyId());
  const cache = readPublicLinkCache();
  delete cache[token];
  writePublicLinkCache(cache);

  if (!options?.isDemoMode) {
    const remaining = loadLocalContractorLinks(cid).filter((item) => item.token !== token);
    saveLocalContractorLinks(remaining, cid);
    if (!isQuotaCooldownActive()) {
      try {
        await deleteContractorLinkFromCloud(token, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Contractor link cloud delete warning:', err);
      }
    }
  }
}

export async function saveCompanyContractorSubmissionReview(
  submission: ContractorPortalSubmission,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<ContractorPortalSubmission> {
  const cid = sanitizeCompanyId(options?.companyId || submission.orgId || getActiveCompanyId());
  const normalized: ContractorPortalSubmission = {
    ...submission,
    orgId: cid,
    updatedAt: new Date().toISOString(),
  };
  registerPublicSubmissionsInLocalCache([normalized]);

  if (!options?.isDemoMode) {
    const existing = loadLocalContractorSubmissions(cid).filter((item) => item.id !== normalized.id);
    saveLocalContractorSubmissions([normalized, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveContractorSubmissionReviewToCloud(normalized, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Contractor submission review sync warning:', err);
      }
    }
  }
  return normalized;
}
