import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import {
  storage,
  fetchComplianceDocumentsFromCloud,
  saveComplianceDocumentToCloud,
  deleteComplianceDocumentFromCloud,
  isFirestoreQuotaError,
  isQuotaCooldownActive,
  markQuotaExceededNow,
} from '../firebase';
import type {
  ComplianceDocument,
  DocumentCategory,
  DocumentEntityType,
  DocumentExpiryStatus,
  DocumentOutcome,
} from '../types';
import { getActiveCompanyId, sanitizeCompanyId, scopedStorageKey } from '../utils/companyContext';
import { sanitizeDocId } from '../utils/storage';

export const DOCUMENTS_STORAGE_KEY_BASE = 'estates_cafm_compliance_documents_v1';

export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_LOCAL_FALLBACK_DATA_URL_BYTES = 180 * 1024; // Safe localStorage threshold

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  statutory_certificate: 'Statutory Certificate',
  service_sheet: 'Service Sheet / Job Report',
  rams: 'RAMS (Risk Assessment & Method Statement)',
  insurance: 'Insurance Certificate',
  accreditation: 'Contractor Accreditation',
  om_manual: 'O&M Manual / Schematic',
  commissioning: 'Commissioning Record',
  warranty: 'Warranty & Guarantee',
  fault_photo: 'Fault / Job Photo',
  quote_or_invoice: 'Quote / Invoice',
  purchase_order: 'Purchase Order (PO)',
  contractor_quote: 'Contractor Quote / Estimate',
  invoice: 'Contractor Invoice / Job Costing',
  permit_to_work: 'Digital Permit-to-Work (PTW)',
};

export const DOCUMENT_CATEGORY_OPTIONS: {
  value: DocumentCategory;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'statutory_certificate', label: 'Statutory Certificate', shortLabel: 'Statutory Cert' },
  { value: 'permit_to_work', label: 'Digital Permit-to-Work (Hot Works / LOTO / Height)', shortLabel: 'Permit-to-Work' },
  { value: 'purchase_order', label: 'Purchase Order (PO)', shortLabel: 'Purchase Order' },
  { value: 'contractor_quote', label: 'Contractor Quote / Estimate', shortLabel: 'Quote' },
  { value: 'invoice', label: 'Contractor Invoice / Job Costing', shortLabel: 'Invoice' },
  { value: 'service_sheet', label: 'Service Sheet / Job Report', shortLabel: 'Service Sheet' },
  { value: 'rams', label: 'RAMS (Risk Assessment & Method Statement)', shortLabel: 'RAMS' },
  { value: 'insurance', label: 'Public / Employers Liability Insurance', shortLabel: 'Insurance' },
  { value: 'accreditation', label: 'Contractor Accreditation (SafeContractor / CHAS / NICEIC)', shortLabel: 'Accreditation' },
  { value: 'om_manual', label: 'O&M Manual / Technical Schematic', shortLabel: 'O&M Manual' },
  { value: 'commissioning', label: 'Commissioning Record & Test Sheet', shortLabel: 'Commissioning' },
  { value: 'warranty', label: 'OEM Warranty & Parts Guarantee', shortLabel: 'Warranty' },
  { value: 'fault_photo', label: 'Fault / Before & After Photo', shortLabel: 'Job Photo' },
  { value: 'quote_or_invoice', label: 'Quote / Invoice (Legacy)', shortLabel: 'Quote / Invoice' },
];

export const UK_CERTIFICATE_TYPES: string[] = [
  'Commercial Gas Safety Certificate (CP15 / CP17)',
  'Domestic Gas Safety Record (CP12)',
  'Fixed Wire Electrical Inspection (EICR)',
  'LOLER Thorough Examination (6-Month / 12-Month)',
  'L8 Legionella Water Hygiene / Sample Report',
  'F-Gas Refrigerant Leak Check Log',
  'Fire Alarm Inspection & Servicing (BS 5839)',
  'Emergency Lighting Certificate (BS 5266)',
  'Fire Risk Assessment (FRA)',
  'Asbestos Management Survey / Re-inspection (CAR 2012)',
  'Fall Arrest / Eyebolt Pull Test Certificate (BS 7883)',
  'TMV3 Thermostatic Mixing Valve Service Record',
  'Public & Employers Liability Insurance',
  'SafeContractor / CHAS / BAFE / NICEIC Accreditation',
  'RAMS (Risk Assessment & Method Statement)',
  'Purchase Order (External / Finance PO)',
  'Contractor Quote / Remedial Estimate',
  'Contractor Invoice / Job Costing',
  'PPM Service Sheet / Engineer Job Report',
  'O&M Manual / As-Built Drawing',
  'Commissioning Record / Witness Test Certificate',
  'Manufacturer Warranty & Extended Guarantee',
  'Before / After Fault Photo',
  'Other Compliance Document',
];

export const DOCUMENT_OUTCOME_OPTIONS: DocumentOutcome[] = [
  'Pass',
  'Advisory',
  'Fail',
  'N/A',
];

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateDocumentFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  const mime = (file.type || '').toLowerCase();
  const isPdf = mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage =
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/webp' ||
    /\.(jpe?g|png|webp)$/i.test(file.name);

  if (!isPdf && !isImage) {
    return {
      valid: false,
      error: 'Only PDF documents and JPEG, PNG, or WebP images are supported.',
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected file is empty.',
    };
  }

  if (isPdf && file.size > MAX_PDF_BYTES) {
    return {
      valid: false,
      error: `PDF exceeds the 15 MB limit (${formatFileSize(file.size)}).`,
    };
  }

  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `Image exceeds the 5 MB limit (${formatFileSize(file.size)}).`,
    };
  }

  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeStorageFileName(rawName: string): string {
  const trimmed = (rawName || 'document.pdf').trim();
  const safe = trimmed
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return safe || 'document.pdf';
}

export function buildDocumentStoragePath(params: {
  companyId: string;
  entityType: DocumentEntityType;
  entityId: string;
  docId: string;
  fileName: string;
}): string {
  const cid = sanitizeCompanyId(params.companyId);
  const safeEntityId = sanitizeDocId(params.entityId) || 'general';
  const safeDocId = sanitizeDocId(params.docId) || `doc-${Date.now()}`;
  const safeFile = sanitizeStorageFileName(params.fileName);
  return `tenants/${cid}/${params.entityType}/${safeEntityId}/${safeDocId}_${safeFile}`;
}

export function getDaysUntilExpiry(
  expiryDate?: string,
  referenceDate: Date = new Date()
): number | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) {
    return null;
  }
  const [y, m, d] = expiryDate.trim().split('-').map(Number);
  const expiryUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((expiryUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

export function getDocumentExpiryStatus(
  expiryDate?: string,
  referenceDate: Date = new Date()
): DocumentExpiryStatus {
  const days = getDaysUntilExpiry(expiryDate, referenceDate);
  if (days === null) return 'no_expiry';
  if (days < 0) return 'expired';
  if (days <= 30) return 'expiring_30d';
  if (days <= 60) return 'expiring_60d';
  return 'valid';
}

export interface DocumentComplianceSummary {
  total: number;
  statutoryCount: number;
  expiredCount: number;
  expiring30Count: number;
  expiring60Count: number;
  validCount: number;
  failedOutcomeCount: number;
  advisoryOutcomeCount: number;
}

export function summarizeDocumentCompliance(
  documents: ComplianceDocument[],
  referenceDate: Date = new Date()
): DocumentComplianceSummary {
  let statutoryCount = 0;
  let expiredCount = 0;
  let expiring30Count = 0;
  let expiring60Count = 0;
  let validCount = 0;
  let failedOutcomeCount = 0;
  let advisoryOutcomeCount = 0;

  for (const docItem of documents) {
    if (docItem.category === 'statutory_certificate') statutoryCount += 1;
    if (docItem.outcome === 'Fail') failedOutcomeCount += 1;
    if (docItem.outcome === 'Advisory') advisoryOutcomeCount += 1;

    const status = getDocumentExpiryStatus(docItem.expiryDate, referenceDate);
    if (status === 'expired') expiredCount += 1;
    else if (status === 'expiring_30d') expiring30Count += 1;
    else if (status === 'expiring_60d') expiring60Count += 1;
    else if (status === 'valid') validCount += 1;
  }

  return {
    total: documents.length,
    statutoryCount,
    expiredCount,
    expiring30Count,
    expiring60Count,
    validCount,
    failedOutcomeCount,
    advisoryOutcomeCount,
  };
}

export function getDocumentsForAsset(
  documents: ComplianceDocument[],
  assetId: string,
  assetCode?: string
): ComplianceDocument[] {
  const normCode = (assetCode || '').trim().toLowerCase();
  return documents
    .filter(
      (d) =>
        (d.entityType === 'asset' && d.entityId === assetId) ||
        d.assetId === assetId ||
        (normCode && (d.assetCode || '').trim().toLowerCase() === normCode)
    )
    .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
}

export function getDocumentsForContractor(
  documents: ComplianceDocument[],
  contractorId: string,
  contractorName?: string
): ComplianceDocument[] {
  const normName = (contractorName || '').trim().toLowerCase();
  return documents
    .filter(
      (d) =>
        (d.entityType === 'contractor' && d.entityId === contractorId) ||
        d.contractorId === contractorId ||
        (normName && (d.contractorName || '').trim().toLowerCase() === normName)
    )
    .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
}

export function getDocumentsForReactiveJob(
  documents: ComplianceDocument[],
  jobId: string
): ComplianceDocument[] {
  return documents
    .filter((d) => d.entityType === 'reactive_job' && d.entityId === jobId)
    .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
}

export function getDocumentsForCallout(
  documents: ComplianceDocument[],
  calloutId: string
): ComplianceDocument[] {
  return documents
    .filter((d) => d.entityType === 'callout' && d.entityId === calloutId)
    .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''));
}

export function loadLocalComplianceDocuments(companyId?: string): ComplianceDocument[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    const raw = localStorage.getItem(scopedStorageKey(DOCUMENTS_STORAGE_KEY_BASE, cid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ComplianceDocument[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalComplianceDocuments(
  documents: ComplianceDocument[],
  companyId?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
    localStorage.setItem(
      scopedStorageKey(DOCUMENTS_STORAGE_KEY_BASE, cid),
      JSON.stringify(documents)
    );
  } catch {
    // Ignore localStorage quota failures gracefully
  }
}

async function compressImageForUpload(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || typeof document === 'undefined') {
    return file;
  }

  return new Promise<Blob>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(file);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(file);
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob || file),
          'image/jpeg',
          0.82
        );
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function readSmallFileAsDataUrl(file: Blob): Promise<string> {
  if (file.size > MAX_LOCAL_FALLBACK_DATA_URL_BYTES) {
    return '';
  }
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  });
}

export interface UploadComplianceDocumentInput {
  file: File;
  companyId?: string;
  entityType: DocumentEntityType;
  entityId: string;
  assetId?: string;
  additionalAssetIds?: string[];
  assetCode?: string;
  building?: string;
  contractorId?: string;
  contractorName?: string;
  category: DocumentCategory;
  title: string;
  certificateType?: string;
  certificateNumber?: string;
  issuedDate?: string;
  expiryDate?: string;
  outcome?: DocumentOutcome;
  ramsReviewStatus?: ComplianceDocument['ramsReviewStatus'];
  notes?: string;
  uploadedBy: string;
  isDemoMode?: boolean;
  onProgress?: (percent: number) => void;
}

export async function uploadComplianceDocument(
  input: UploadComplianceDocumentInput
): Promise<ComplianceDocument> {
  const validation = validateDocumentFile(input.file);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid file.');
  }

  const cid = sanitizeCompanyId(input.companyId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const docId = `DOC-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const isImage = input.file.type.startsWith('image/');
  const uploadBlob = isImage ? await compressImageForUpload(input.file) : input.file;
  const contentType = isImage ? 'image/jpeg' : input.file.type || 'application/pdf';
  const safeFileName = sanitizeStorageFileName(input.file.name);
  const storagePath = buildDocumentStoragePath({
    companyId: cid,
    entityType: input.entityType,
    entityId: input.entityId,
    docId,
    fileName: safeFileName,
  });

  let downloadUrl = '';
  let isLocalFallback = Boolean(input.isDemoMode);

  if (!input.isDemoMode && !isQuotaCooldownActive()) {
    try {
      const storageRef = ref(storage, storagePath);
      await new Promise<void>((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, uploadBlob, {
          contentType,
          customMetadata: {
            orgId: cid,
            entityType: input.entityType,
            entityId: input.entityId,
            uploadedBy: input.uploadedBy.slice(0, 128),
          },
        });

        task.on(
          'state_changed',
          (snapshot) => {
            if (input.onProgress && snapshot.totalBytes > 0) {
              input.onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
            }
          },
          (error) => reject(error),
          () => resolve()
        );
      });
      downloadUrl = await getDownloadURL(storageRef);
      isLocalFallback = false;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markQuotaExceededNow();
      }
      console.warn(
        'Firebase Storage upload unavailable (check storage.rules deployment); saving document metadata locally:',
        err
      );
      isLocalFallback = true;
    }
  }

  if (isLocalFallback) {
    input.onProgress?.(100);
    // Preserve small images AND small PDFs (<180KB) as data URLs for local/demo persistence
    downloadUrl = await readSmallFileAsDataUrl(uploadBlob);
    if (!downloadUrl && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      downloadUrl = URL.createObjectURL(uploadBlob);
    }
  }

  const normalizedExtraAssetIds = Array.isArray(input.additionalAssetIds)
    ? Array.from(
        new Set(
          input.additionalAssetIds
            .map((id) => String(id || '').trim())
            .filter((id) => Boolean(id) && id !== input.assetId)
        )
      ).slice(0, 60)
    : undefined;

  const cloudSafeUrl =
    downloadUrl.startsWith('https://') || downloadUrl.startsWith('http://')
      ? downloadUrl.slice(0, 2048)
      : '';

  const record: ComplianceDocument = {
    id: docId,
    orgId: cid,
    entityType: input.entityType,
    entityId: input.entityId,
    ...(input.assetId ? { assetId: input.assetId } : {}),
    ...(normalizedExtraAssetIds && normalizedExtraAssetIds.length > 0
      ? { additionalAssetIds: normalizedExtraAssetIds }
      : {}),
    ...(input.assetCode ? { assetCode: input.assetCode.trim().slice(0, 64) } : {}),
    ...(input.building ? { building: input.building.trim().slice(0, 128) } : {}),
    ...(input.contractorId ? { contractorId: input.contractorId } : {}),
    ...(input.contractorName ? { contractorName: input.contractorName.trim().slice(0, 256) } : {}),
    category: input.category,
    title: (input.title || safeFileName).trim().slice(0, 200),
    ...(input.certificateType ? { certificateType: input.certificateType.trim().slice(0, 128) } : {}),
    ...(input.certificateNumber ? { certificateNumber: input.certificateNumber.trim().slice(0, 64) } : {}),
    ...(input.issuedDate ? { issuedDate: input.issuedDate.trim().slice(0, 32) } : {}),
    ...(input.expiryDate ? { expiryDate: input.expiryDate.trim().slice(0, 32) } : {}),
    ...(input.outcome ? { outcome: input.outcome } : {}),
    ...(input.ramsReviewStatus ? { ramsReviewStatus: input.ramsReviewStatus } : {}),
    storagePath,
    downloadUrl: downloadUrl.startsWith('blob:') ? '' : downloadUrl,
    fileName: safeFileName,
    contentType,
    fileSizeBytes: uploadBlob.size,
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 1000) } : {}),
    uploadedBy: (input.uploadedBy || 'Estates Team').trim().slice(0, 128),
    uploadedAt: nowIso,
    updatedAt: nowIso,
    ...(isLocalFallback ? { isLocalFallback: true } : {}),
  };

  if (!input.isDemoMode && !isQuotaCooldownActive()) {
    try {
      const cloudRecord: ComplianceDocument = isLocalFallback
        ? { ...record, downloadUrl: cloudSafeUrl, isLocalFallback: true }
        : record;
      await saveComplianceDocumentToCloud(cloudRecord, cid);
    } catch (err) {
      console.warn('Firestore metadata write fallback for compliance document:', err);
      record.isLocalFallback = true;
    }
  }

  // Return live blob URL in-memory for immediate same-session preview if local fallback
  const sessionRecord: ComplianceDocument =
    downloadUrl.startsWith('blob:') ? { ...record, downloadUrl } : record;

  if (!input.isDemoMode) {
    const existing = loadLocalComplianceDocuments(cid).filter((d) => d.id !== record.id);
    saveLocalComplianceDocuments([record, ...existing], cid);
  }

  return sessionRecord;
}

export async function fetchAllCompanyDocuments(
  companyId?: string,
  actor?: import('../utils/rbac').RbacActorContext
): Promise<ComplianceDocument[]> {
  const cid = sanitizeCompanyId(companyId || getActiveCompanyId());
  const local = loadLocalComplianceDocuments(cid);
  let records = local;
  if (!isQuotaCooldownActive()) {
    try {
      const cloud = await fetchComplianceDocumentsFromCloud(cid);
      const mergedMap = new Map<string, ComplianceDocument>();
      for (const docItem of cloud) {
        mergedMap.set(docItem.id, docItem);
      }
      // Preserve any local-only fallback uploads not yet in cloud
      for (const localItem of local) {
        if (localItem.isLocalFallback && !mergedMap.has(localItem.id)) {
          mergedMap.set(localItem.id, localItem);
        }
      }
      const merged = Array.from(mergedMap.values()).sort((a, b) =>
        (b.uploadedAt || '').localeCompare(a.uploadedAt || '')
      );
      saveLocalComplianceDocuments(merged, cid);
      records = merged;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        markQuotaExceededNow();
      }
      records = local;
    }
  }
  if (actor) {
    const { scopeComplianceDocumentsForActor } = await import('../utils/rbac');
    return scopeComplianceDocumentsForActor(records, actor);
  }
  return records;
}

/**
 * Audit Guardrail: Archive or void a verified/statutory compliance document
 * with a mandatory reason instead of hard-deleting it.
 */
export async function archiveComplianceDocument(
  docItem: ComplianceDocument,
  reason: string,
  actorName: string,
  options?: { isDemoMode?: boolean; companyId?: string; mode?: 'archived' | 'voided' }
): Promise<ComplianceDocument> {
  const { validateVoidArchiveReason } = await import('../utils/rbac');
  const check = validateVoidArchiveReason(reason);
  if (!check.valid) {
    throw new Error(check.error || 'A valid audit reason is required.');
  }
  const cid = sanitizeCompanyId(options?.companyId || docItem.orgId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const updated: ComplianceDocument = {
    ...docItem,
    recordStatus: options?.mode || 'archived',
    archivedAt: nowIso,
    archivedBy: actorName,
    archiveReason: reason.trim().slice(0, 500),
    updatedAt: nowIso,
  };
  if (!options?.isDemoMode) {
    const existing = loadLocalComplianceDocuments(cid).filter((d) => d.id !== updated.id);
    saveLocalComplianceDocuments([updated, ...existing], cid);
    if (!isQuotaCooldownActive()) {
      try {
        await saveComplianceDocumentToCloud(updated, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) markQuotaExceededNow();
        console.warn('Firestore compliance document archive warning:', err);
      }
    }
  }
  return updated;
}

export async function deleteComplianceDocument(
  docItem: ComplianceDocument,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<void> {
  const { canHardDeleteRecord } = await import('../utils/rbac');
  const guard = canHardDeleteRecord('compliance_document', docItem);
  if (!guard.allowed) {
    throw new Error(
      guard.reason ||
        'Verified or statutory compliance documents cannot be hard-deleted. Use Archive / Void with a reason instead.'
    );
  }
  const cid = sanitizeCompanyId(options?.companyId || docItem.orgId || getActiveCompanyId());

  if (!options?.isDemoMode) {
    if (docItem.storagePath && !docItem.isLocalFallback) {
      try {
        await deleteObject(ref(storage, docItem.storagePath));
      } catch (err) {
        console.warn('Storage object delete warning (continuing metadata cleanup):', err);
      }
    }
    try {
      await deleteComplianceDocumentFromCloud(docItem.id, cid);
    } catch (err) {
      console.warn('Firestore document delete warning:', err);
    }
    const remaining = loadLocalComplianceDocuments(cid).filter((d) => d.id !== docItem.id);
    saveLocalComplianceDocuments(remaining, cid);
  }
}

export async function updateComplianceDocumentMetadata(
  docItem: ComplianceDocument,
  patch: Partial<
    Pick<
      ComplianceDocument,
      | 'title'
      | 'category'
      | 'certificateType'
      | 'certificateNumber'
      | 'issuedDate'
      | 'expiryDate'
      | 'outcome'
      | 'ramsReviewStatus'
      | 'notes'
      | 'verifiedAt'
      | 'verifiedBy'
    >
  >,
  options?: { isDemoMode?: boolean; companyId?: string }
): Promise<ComplianceDocument> {
  const cid = sanitizeCompanyId(options?.companyId || docItem.orgId || getActiveCompanyId());
  const nowIso = new Date().toISOString();
  const updated: ComplianceDocument = {
    ...docItem,
    ...patch,
    orgId: cid,
    title: (patch.title ?? docItem.title).trim().slice(0, 200),
    updatedAt: nowIso,
  };

  if (!options?.isDemoMode) {
    if (!updated.isLocalFallback && !isQuotaCooldownActive()) {
      try {
        await saveComplianceDocumentToCloud(updated, cid);
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          markQuotaExceededNow();
        }
        console.warn('Firestore metadata update fallback for compliance document:', err);
      }
    }
    const existing = loadLocalComplianceDocuments(cid).filter((d) => d.id !== updated.id);
    saveLocalComplianceDocuments([updated, ...existing], cid);
  }

  return updated;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildComplianceDocumentsCsv(
  documents: ComplianceDocument[],
  referenceDate: Date = new Date()
): string {
  const headers = [
    'Document ID',
    'Title',
    'Category',
    'Certificate Type',
    'Certificate Number',
    'Outcome',
    'Entity Type',
    'Asset Code',
    'Building',
    'Contractor',
    'Issued Date',
    'Expiry Date',
    'Expiry Status',
    'File Name',
    'File Size',
    'Uploaded By',
    'Uploaded At',
    'Storage Path',
  ];

  const rows = documents.map((d) => {
    const expiryStatus = getDocumentExpiryStatus(d.expiryDate, referenceDate);
    return [
      d.id,
      d.title,
      DOCUMENT_CATEGORY_LABELS[d.category] || d.category,
      d.certificateType || '',
      d.certificateNumber || '',
      d.outcome || '',
      d.entityType,
      d.assetCode || '',
      d.building || '',
      d.contractorName || '',
      d.issuedDate || '',
      d.expiryDate || '',
      expiryStatus,
      d.fileName,
      formatFileSize(d.fileSizeBytes),
      d.uploadedBy,
      d.uploadedAt,
      d.storagePath,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function downloadComplianceDocumentsCsv(
  documents: ComplianceDocument[],
  companyName: string
): void {
  const csv = buildComplianceDocumentsCsv(documents);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'estates';
  const dateStamp = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-compliance-certificate-vault-${dateStamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
