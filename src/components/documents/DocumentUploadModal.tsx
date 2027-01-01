import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorSupplier,
  DocumentCategory,
  DocumentEntityType,
  DocumentOutcome,
} from '../../types';
import {
  DOCUMENT_CATEGORY_OPTIONS,
  DOCUMENT_OUTCOME_OPTIONS,
  UK_CERTIFICATE_TYPES,
  formatFileSize,
  validateDocumentFile,
} from '../../services/documentVaultService';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

export interface DocumentUploadPayload {
  file: File;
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
  onProgress?: (percent: number) => void;
}

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  defaultEntityType?: DocumentEntityType;
  defaultEntityId?: string;
  defaultAsset?: AssetItem | null;
  defaultContractor?: ContractorSupplier | null;
  defaultCategory?: DocumentCategory;
  defaultCertificateType?: string;
  defaultTitle?: string;
  defaultBuilding?: string;
  defaultNotes?: string;
  preselectedFile?: File | null;
  assets?: AssetItem[];
  contractors?: ContractorSupplier[];
  heading?: string;
  subheading?: string;
}

const INPUT_CLASS =
  'w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 dark:focus:border-teal-400 focus:ring-2 focus:ring-teal-600/15 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  isOpen,
  onClose,
  onUpload,
  defaultEntityType = 'asset' as DocumentEntityType,
  defaultEntityId,
  defaultAsset,
  defaultContractor,
  defaultCategory = 'statutory_certificate' as DocumentCategory,
  defaultCertificateType,
  defaultTitle,
  defaultBuilding,
  defaultNotes,
  preselectedFile,
  assets = [],
  contractors = [],
  heading,
  subheading,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>(defaultCategory);
  const [title, setTitle] = useState<string>('');
  const [certificateType, setCertificateType] = useState<string>(UK_CERTIFICATE_TYPES[0]);
  const [certificateNumber, setCertificateNumber] = useState<string>('');
  const [issuedDate, setIssuedDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [outcome, setOutcome] = useState<DocumentOutcome>('Pass');
  const [notes, setNotes] = useState<string>('');
  const [selectedEntityMode, setSelectedEntityMode] = useState<'asset' | 'contractor'>(
    defaultEntityType === 'contractor' || Boolean(defaultContractor) ? 'contractor' : 'asset'
  );
  const [selectedAssetId, setSelectedAssetId] = useState<string>(defaultAsset?.id || '');
  const [selectedContractorId, setSelectedContractorId] = useState<string>(
    defaultContractor?.id || ''
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isEntityLocked = Boolean(defaultEntityId || defaultAsset || defaultContractor);

  const certificateTypeOptions = useMemo(() => {
    if (defaultCertificateType && !UK_CERTIFICATE_TYPES.includes(defaultCertificateType)) {
      return [defaultCertificateType, ...UK_CERTIFICATE_TYPES];
    }
    return UK_CERTIFICATE_TYPES;
  }, [defaultCertificateType]);

  useEffect(() => {
    if (!isOpen) return;
    setCategory(defaultCategory);

    let initialFile: File | null = null;
    let initialError: string | null = null;
    if (preselectedFile) {
      const check = validateDocumentFile(preselectedFile);
      if (check.valid) {
        initialFile = preselectedFile;
      } else {
        initialError = check.error || 'Unsupported file.';
      }
    }
    setFile(initialFile);

    const derivedTitle =
      defaultTitle?.trim() ||
      (initialFile
        ? initialFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 140)
        : '');
    setTitle(derivedTitle);

    setCertificateType(
      defaultCertificateType?.trim() ||
        (defaultCategory === 'insurance'
          ? 'Public & Employers Liability Insurance'
          : defaultCategory === 'rams'
          ? 'RAMS (Risk Assessment & Method Statement)'
          : defaultCategory === 'accreditation'
          ? 'SafeContractor / CHAS / BAFE / NICEIC Accreditation'
          : defaultCategory === 'fault_photo'
          ? 'Before / After Fault Photo'
          : defaultCategory === 'om_manual'
          ? 'O&M Manual / As-Built Drawing'
          : defaultCategory === 'service_sheet'
          ? 'PPM Service Sheet / Engineer Job Report'
          : UK_CERTIFICATE_TYPES[0])
    );
    setCertificateNumber('');
    setIssuedDate(new Date().toISOString().slice(0, 10));
    setExpiryDate('');
    setOutcome(
      defaultCategory === 'fault_photo' || defaultCategory === 'om_manual' ? 'N/A' : 'Pass'
    );
    setNotes(defaultNotes?.trim() || '');
    setSelectedEntityMode(
      defaultEntityType === 'contractor' || Boolean(defaultContractor) ? 'contractor' : 'asset'
    );
    setSelectedAssetId(defaultAsset?.id || '');
    setSelectedContractorId(defaultContractor?.id || '');
    setIsUploading(false);
    setProgress(0);
    setErrorMessage(initialError);
  }, [
    isOpen,
    defaultCategory,
    defaultEntityType,
    defaultAsset,
    defaultContractor,
    defaultCertificateType,
    defaultTitle,
    defaultNotes,
    preselectedFile,
  ]);

  const physicalAssets = useMemo(
    () =>
      assets
        .filter((a) => !a.isVirtualParent)
        .sort((a, b) => (a.assetCode || '').localeCompare(b.assetCode || '')),
    [assets]
  );

  const sortedContractors = useMemo(
    () => [...contractors].sort((a, b) => a.companyName.localeCompare(b.companyName)),
    [contractors]
  );

  if (!isOpen) return null;

  const handleSelectFile = (chosen: File | null) => {
    setErrorMessage(null);
    if (!chosen) return;
    const check = validateDocumentFile(chosen);
    if (!check.valid) {
      setErrorMessage(check.error || 'Unsupported file.');
      return;
    }
    setFile(chosen);
    if (!title.trim()) {
      const stripped = chosen.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setTitle(stripped.slice(0, 140));
    }
    if (chosen.type.startsWith('image/') && category === 'statutory_certificate') {
      // Keep category if user intentionally uploaded photo of a paper cert, no forced override
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!file) {
      setErrorMessage('Please select a PDF or image file to upload.');
      return;
    }

    if (!title.trim()) {
      setErrorMessage('Please enter a document title.');
      return;
    }

    let entityType: DocumentEntityType = defaultEntityType;
    let entityId = defaultEntityId || '';
    let linkedAsset = defaultAsset || null;
    let linkedContractor = defaultContractor || null;

    if (!isEntityLocked) {
      if (selectedEntityMode === 'contractor') {
        entityType = 'contractor';
        linkedContractor = sortedContractors.find((c) => c.id === selectedContractorId) || null;
        entityId = linkedContractor?.id || 'general-contractors';
      } else {
        entityType = 'asset';
        linkedAsset = physicalAssets.find((a) => a.id === selectedAssetId) || null;
        entityId = linkedAsset?.id || 'estate-general';
      }
    } else if (!entityId) {
      entityId = linkedAsset?.id || linkedContractor?.id || 'estate-general';
    }

    setIsUploading(true);
    setProgress(10);
    try {
      await onUpload({
        file,
        entityType,
        entityId,
        assetId: linkedAsset?.id,
        assetCode: linkedAsset?.assetCode,
        building: linkedAsset?.building || defaultBuilding || undefined,
        contractorId: linkedContractor?.id,
        contractorName: linkedContractor?.companyName,
        category,
        title: title.trim(),
        certificateType: certificateType || undefined,
        certificateNumber: certificateNumber.trim() || undefined,
        issuedDate: issuedDate || undefined,
        expiryDate: expiryDate || undefined,
        outcome,
        notes: notes.trim() || undefined,
        onProgress: (pct) => setProgress(pct),
      });
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload document.');
      setIsUploading(false);
    }
  };

  const showCertFields = category !== 'fault_photo';

  return (
    <SlideOverDrawer
      id="document-upload-modal-backdrop"
      panelId="document-upload-modal-panel"
      size="2xl"
      zIndexClass="z-[70]"
      closeOnBackdropClick={!isUploading}
      closeOnEscape={!isUploading}
      ariaLabelledBy="document-upload-title"
      onClose={onClose}
    >
      <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
            <UploadCloud className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-teal-300 font-semibold uppercase tracking-wide">
              Compliance Document Vault
            </div>
            <h2 id="document-upload-title" className="text-base font-bold text-white truncate">
              {heading || 'Upload Compliance Certificate or Document'}
            </h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {subheading ||
                (defaultAsset
                  ? `Linked to ${defaultAsset.assetCode} · ${defaultAsset.assetDescription}`
                  : defaultContractor
                  ? `Linked to contractor ${defaultContractor.companyName}`
                  : 'PDF up to 15 MB · JPEG, PNG, or WebP images up to 5 MB')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isUploading}
          aria-label="Close upload drawer"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Drag & Drop File Zone */}
          <div>
            <label className={LABEL_CLASS}>File Attachment (PDF or Image) *</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
            />
            <div
              onClick={() => !isUploading && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleSelectFile(e.dataTransfer.files?.[0] || null);
              }}
              className={`p-5 rounded-xl border-2 border-dashed text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
                  : file
                  ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20'
                  : 'border-slate-300 dark:border-slate-700 hover:border-teal-500 bg-slate-50/70 dark:bg-slate-900/50'
              }`}
            >
              {file ? (
                <div className="flex items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      {file.type.startsWith('image/') ? (
                        <ImageIcon className="w-5 h-5" />
                      ) : (
                        <FileText className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatFileSize(file.size)} · {file.type || 'PDF'} · Click to replace
                      </div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <UploadCloud className="w-7 h-7 text-slate-400 mx-auto" />
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Drop PDF or photo here, or click to browse
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Gas Safe CP15, EICR, LOLER, L8, Insurance PDFs (≤15 MB) · Job Photos (≤5 MB)
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Optional Entity Linker (when opened from central Document Vault) */}
          {!isEntityLocked && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Link Document To:
                </span>
                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedEntityMode('asset')}
                    className={`px-3 py-1 font-medium cursor-pointer ${
                      selectedEntityMode === 'asset'
                        ? 'bg-slate-900 dark:bg-teal-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Asset / Plant
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEntityMode('contractor')}
                    className={`px-3 py-1 font-medium cursor-pointer ${
                      selectedEntityMode === 'contractor'
                        ? 'bg-slate-900 dark:bg-teal-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Contractor
                  </button>
                </div>
              </div>

              {selectedEntityMode === 'asset' ? (
                <div>
                  <label className={LABEL_CLASS}>Select Asset (optional)</label>
                  <select
                    value={selectedAssetId}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Estate-wide / General Compliance</option>
                    {physicalAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.assetCode} — {a.assetDescription} ({a.building})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className={LABEL_CLASS}>Select Contractor (optional)</label>
                  <select
                    value={selectedContractorId}
                    onChange={(e) => setSelectedContractorId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">General Contractor Compliance</option>
                    {sortedContractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.tradeCategory})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Category & Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={LABEL_CLASS}>Document Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className={INPUT_CLASS}
              >
                {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS}>Document Title *</label>
              <input
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Main Boiler CP15 Gas Safety Certificate 2026"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {showCertFields && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Certificate / Standard Type</label>
                  <select
                    value={certificateType}
                    onChange={(e) => setCertificateType(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {certificateTypeOptions.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Certificate / Reference Number</label>
                  <input
                    type="text"
                    maxLength={64}
                    value={certificateNumber}
                    onChange={(e) => setCertificateNumber(e.target.value)}
                    placeholder="e.g. CP15-2026-88412"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Issued Date</label>
                  <input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Expiry / Next Renewal</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Inspection Outcome</label>
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value as DocumentOutcome)}
                    className={INPUT_CLASS}
                  >
                    {DOCUMENT_OUTCOME_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className={LABEL_CLASS}>Notes / Remedials Referenced</label>
            <textarea
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional summary of advisories, inspector comments, or photo caption..."
              className={INPUT_CLASS}
            />
          </div>

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-teal-700 dark:text-teal-300">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading to Firebase Storage Vault…</span>
                </span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 transition-all duration-200"
                  style={{ width: `${Math.max(10, progress)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <footer className="shrink-0 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/80 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isUploading || !file}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading…</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload to Vault</span>
              </>
            )}
          </button>
        </footer>
      </form>
    </SlideOverDrawer>
  );
};
