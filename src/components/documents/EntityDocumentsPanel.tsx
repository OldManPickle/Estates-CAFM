import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorSupplier,
  DocumentCategory,
  DocumentEntityType,
} from '../../types';
import {
  DOCUMENT_CATEGORY_LABELS,
  formatFileSize,
  getDaysUntilExpiry,
  getDocumentExpiryStatus,
} from '../../services/documentVaultService';
import { DocumentUploadModal, DocumentUploadPayload } from './DocumentUploadModal';

interface EntityDocumentsPanelProps {
  documents: ComplianceDocument[];
  entityType: DocumentEntityType;
  entityId: string;
  asset?: AssetItem | null;
  contractor?: ContractorSupplier | null;
  defaultCategory?: DocumentCategory;
  heading?: string;
  emptyLabel?: string;
  canUpload?: boolean;
  canDelete?: boolean;
  compact?: boolean;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument?: (doc: ComplianceDocument) => Promise<void> | void;
}

export function renderExpiryBadge(expiryDate?: string): React.ReactNode {
  const status = getDocumentExpiryStatus(expiryDate);
  const days = getDaysUntilExpiry(expiryDate);

  if (status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
        <AlertTriangle className="w-3 h-3" />
        <span>Expired {days !== null ? `${Math.abs(days)}d ago` : ''}</span>
      </span>
    );
  }
  if (status === 'expiring_30d') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <Calendar className="w-3 h-3" />
        <span>Expires in {days}d</span>
      </span>
    );
  }
  if (status === 'expiring_60d') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
        <Calendar className="w-3 h-3" />
        <span>Due in {days}d</span>
      </span>
    );
  }
  if (status === 'valid' && expiryDate) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="w-3 h-3" />
        <span>Valid · {expiryDate}</span>
      </span>
    );
  }
  return null;
}

export const EntityDocumentsPanel: React.FC<EntityDocumentsPanelProps> = ({
  documents,
  entityType,
  entityId,
  asset,
  contractor,
  defaultCategory = 'statutory_certificate',
  heading = 'Certificates & Compliance Documents',
  emptyLabel = 'No certificates, service sheets, or documents uploaded yet.',
  canUpload = true,
  canDelete = false,
  compact = false,
  onUploadDocument,
  onDeleteDocument,
}) => {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const imageDocs = documents.filter((d) => d.contentType.startsWith('image/'));
  const fileDocs = documents.filter((d) => !d.contentType.startsWith('image/'));

  const handleDelete = async (docItem: ComplianceDocument) => {
    if (!onDeleteDocument) return;
    setDeletingId(docItem.id);
    try {
      await onDeleteDocument(docItem);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>{heading}</span>
          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
            ({documents.length})
          </span>
        </h3>

        {canUpload && onUploadDocument && (
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{defaultCategory === 'fault_photo' ? 'Add Photo / File' : 'Upload Document'}</span>
          </button>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="p-5 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 text-xs text-slate-500 dark:text-slate-400">
          {emptyLabel}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Image Gallery (for job photos or photographed certificates) */}
          {imageDocs.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {imageDocs.map((imgDoc) => (
                <div
                  key={imgDoc.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
                >
                  {imgDoc.downloadUrl ? (
                    <a
                      href={imgDoc.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden"
                    >
                      <img
                        src={imgDoc.downloadUrl}
                        alt={imgDoc.title}
                        className="w-full h-full object-cover hover:scale-105 transition-transform"
                      />
                    </a>
                  ) : (
                    <div className="aspect-video bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                  <div className="p-2 flex items-start justify-between gap-1.5 text-[11px]">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {imgDoc.title}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">
                        {imgDoc.uploadedAt.slice(0, 10)} · {formatFileSize(imgDoc.fileSizeBytes)}
                      </div>
                    </div>
                    {canDelete && onDeleteDocument && (
                      <button
                        type="button"
                        disabled={deletingId === imgDoc.id}
                        onClick={() => handleDelete(imgDoc)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PDF / Compliance Certificate List */}
          {fileDocs.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {fileDocs.map((docItem) => (
                <div
                  key={docItem.id}
                  className={`${compact ? 'px-3 py-2.5' : 'px-3.5 py-3'} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {docItem.title}
                        </span>
                        {docItem.outcome && docItem.outcome !== 'N/A' && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              docItem.outcome === 'Pass'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : docItem.outcome === 'Fail'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {docItem.outcome}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{DOCUMENT_CATEGORY_LABELS[docItem.category]}</span>
                        {docItem.certificateNumber && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-slate-700 dark:text-slate-300">
                              Ref {docItem.certificateNumber}
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span>{formatFileSize(docItem.fileSizeBytes)}</span>
                        <span>·</span>
                        <span>Uploaded {docItem.uploadedAt.slice(0, 10)}</span>
                      </div>
                      {docItem.notes && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                          {docItem.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap gap-2 shrink-0">
                    {renderExpiryBadge(docItem.expiryDate)}
                    {docItem.downloadUrl ? (
                      <a
                        href={docItem.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic px-1.5">
                        {docItem.isLocalFallback ? 'Metadata saved' : 'No file link'}
                      </span>
                    )}
                    {canDelete && onDeleteDocument && (
                      <button
                        type="button"
                        disabled={deletingId === docItem.id}
                        onClick={() => handleDelete(docItem)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                        title="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {onUploadDocument && (
        <DocumentUploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onUpload={onUploadDocument}
          defaultEntityType={entityType}
          defaultEntityId={entityId}
          defaultAsset={asset}
          defaultContractor={contractor}
          defaultCategory={defaultCategory}
        />
      )}
    </div>
  );
};
