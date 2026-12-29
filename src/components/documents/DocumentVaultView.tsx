import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Filter,
  Image as ImageIcon,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AssetItem,
  ComplianceDocument,
  ContractorSupplier,
  DocumentCategory,
  DocumentExpiryStatus,
} from '../../types';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_CATEGORY_OPTIONS,
  downloadComplianceDocumentsCsv,
  formatFileSize,
  getDocumentExpiryStatus,
  summarizeDocumentCompliance,
} from '../../services/documentVaultService';
import { renderExpiryBadge } from './EntityDocumentsPanel';
import { DocumentUploadModal, DocumentUploadPayload } from './DocumentUploadModal';
import { LoadMoreBar } from '../shared/LoadMoreBar';

interface DocumentVaultViewProps {
  documents: ComplianceDocument[];
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  activeCompanyName: string;
  canDelete?: boolean;
  isDemoMode?: boolean;
  onUploadDocument: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument: (doc: ComplianceDocument) => Promise<void> | void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
}

type ExpiryFilter = 'all' | DocumentExpiryStatus;

export const DocumentVaultView: React.FC<DocumentVaultViewProps> = ({
  documents,
  assets,
  contractors,
  activeCompanyName,
  canDelete = false,
  onUploadDocument,
  onDeleteDocument,
  onOpenAssetPassport,
  onOpenContractorPassport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(30);

  const summary = useMemo(() => summarizeDocumentCompliance(documents), [documents]);

  // O(1) indexed maps avoid linear `.find()` scans per document row on every render
  const { assetById, assetByCode, contractorById, contractorByLowerName } = useMemo(() => {
    const aById = new Map<string, AssetItem>();
    const aByCode = new Map<string, AssetItem>();
    for (const a of assets) {
      aById.set(a.id, a);
      if (a.assetCode) aByCode.set(a.assetCode, a);
    }
    const cById = new Map<string, ContractorSupplier>();
    const cByName = new Map<string, ContractorSupplier>();
    for (const c of contractors) {
      cById.set(c.id, c);
      if (c.companyName) cByName.set(c.companyName.toLowerCase(), c);
    }
    return {
      assetById: aById,
      assetByCode: aByCode,
      contractorById: cById,
      contractorByLowerName: cByName,
    };
  }, [assets, contractors]);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    documents.forEach((d) => {
      if (d.building?.trim()) set.add(d.building.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (expiryFilter !== 'all' && getDocumentExpiryStatus(d.expiryDate) !== expiryFilter) {
        return false;
      }
      if (buildingFilter !== 'all' && (d.building || '') !== buildingFilter) return false;
      if (q) {
        const haystack = [
          d.title,
          d.certificateType,
          d.certificateNumber,
          d.assetCode,
          d.building,
          d.contractorName,
          d.fileName,
          d.uploadedBy,
          d.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [documents, searchQuery, categoryFilter, expiryFilter, buildingFilter]);

  useEffect(() => {
    setVisibleLimit(30);
  }, [searchQuery, categoryFilter, expiryFilter, buildingFilter]);

  const visibleDocuments = useMemo(
    () => filteredDocuments.slice(0, visibleLimit),
    [filteredDocuments, visibleLimit]
  );

  const handleDelete = async (docItem: ComplianceDocument) => {
    setDeletingId(docItem.id);
    try {
      await onDeleteDocument(docItem);
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setExpiryFilter('all');
    setBuildingFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    expiryFilter !== 'all' ||
    buildingFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>{activeCompanyName} · Statutory Compliance Evidence</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Compliance Certificate &amp; Document Vault
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Centralised Firebase Storage vault for Gas Safe CP15, Fixed Wire EICR, LOLER Thorough
            Examinations, L8 Water Hygiene reports, contractor insurance, RAMS, O&amp;M manuals, and
            job photos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => downloadComplianceDocumentsCsv(filteredDocuments, activeCompanyName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV Index</span>
          </button>
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Certificate / Doc</span>
          </button>
        </div>
      </div>

      {/* Clickable KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setExpiryFilter('all');
            setCategoryFilter('all');
          }}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            expiryFilter === 'all' && categoryFilter === 'all'
              ? 'bg-white dark:bg-slate-900 border-teal-500 ring-2 ring-teal-500/15'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Vault Documents</span>
            <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {summary.total}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.validCount} currently in date
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpiryFilter(expiryFilter === 'expired' ? 'all' : 'expired')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            expiryFilter === 'expired'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 ring-2 ring-rose-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-rose-700 dark:text-rose-400">
            <span>Expired Certificates</span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1.5">
            {summary.expiredCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Immediate renewal action
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpiryFilter(expiryFilter === 'expiring_30d' ? 'all' : 'expiring_30d')}
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            expiryFilter === 'expiring_30d'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-800'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-400">
            <span>Expiring ≤ 30 Days</span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {summary.expiring30Count}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            +{summary.expiring60Count} due in 31–60 days
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setCategoryFilter(
              categoryFilter === 'statutory_certificate' ? 'all' : 'statutory_certificate'
            )
          }
          className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
            categoryFilter === 'statutory_certificate'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <span>Statutory Certificates</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {summary.statutoryCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.failedOutcomeCount > 0
              ? `${summary.failedOutcomeCount} failed · ${summary.advisoryOutcomeCount} advisory`
              : `${summary.advisoryOutcomeCount} advisory outcomes`}
          </div>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search certificate title, ref #, asset code, contractor..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 outline-none focus:border-teal-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
            className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Categories</option>
            {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.shortLabel}
              </option>
            ))}
          </select>

          <select
            value={expiryFilter}
            onChange={(e) => setExpiryFilter(e.target.value as ExpiryFilter)}
            className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Expiry States</option>
            <option value="expired">Expired</option>
            <option value="expiring_30d">Expiring ≤ 30 Days</option>
            <option value="expiring_60d">Expiring 31–60 Days</option>
            <option value="valid">Valid (&gt;60 Days)</option>
            <option value="no_expiry">No Expiry Date</option>
          </select>

          {buildings.length > 0 && (
            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
            >
              <option value="all">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Document Register Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredDocuments.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No compliance documents match your filters
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload statutory certificates, contractor RAMS, insurance PDFs, or O&amp;M manuals to
              build your audit-ready vault.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Document / Certificate</th>
                  <th className="px-4 py-3 font-semibold">Category &amp; Outcome</th>
                  <th className="px-4 py-3 font-semibold">Linked Asset / Contractor</th>
                  <th className="px-4 py-3 font-semibold">Expiry Status</th>
                  <th className="px-4 py-3 font-semibold">Uploaded</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleDocuments.map((docItem) => {
                  const linkedAsset = docItem.assetId
                    ? assetById.get(docItem.assetId)
                    : docItem.assetCode
                    ? assetByCode.get(docItem.assetCode)
                    : undefined;
                  const linkedContractor = docItem.contractorId
                    ? contractorById.get(docItem.contractorId)
                    : docItem.contractorName
                    ? contractorByLowerName.get(docItem.contractorName.toLowerCase())
                    : undefined;

                  return (
                    <tr
                      key={docItem.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5 max-w-sm">
                          <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                            {docItem.contentType.startsWith('image/') ? (
                              <ImageIcon className="w-4 h-4" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {docItem.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {docItem.certificateType || docItem.fileName}
                              {docItem.certificateNumber ? ` · Ref ${docItem.certificateNumber}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {DOCUMENT_CATEGORY_LABELS[docItem.category]}
                        </div>
                        {docItem.outcome && docItem.outcome !== 'N/A' && (
                          <span
                            className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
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
                      </td>

                      <td className="px-4 py-3">
                        {linkedAsset && onOpenAssetPassport ? (
                          <button
                            type="button"
                            onClick={() => onOpenAssetPassport(linkedAsset)}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{linkedAsset.assetCode}</span>
                          </button>
                        ) : docItem.assetCode ? (
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {docItem.assetCode}
                          </span>
                        ) : linkedContractor && onOpenContractorPassport ? (
                          <button
                            type="button"
                            onClick={() => onOpenContractorPassport(linkedContractor)}
                            className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            <Users className="w-3.5 h-3.5 shrink-0" />
                            <span>{linkedContractor.companyName}</span>
                          </button>
                        ) : docItem.contractorName ? (
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {docItem.contractorName}
                          </span>
                        ) : (
                          <span className="text-slate-400">Estate-wide</span>
                        )}
                        {docItem.building && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {docItem.building}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {renderExpiryBadge(docItem.expiryDate) || (
                          <span className="text-[11px] text-slate-400">No expiry set</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {docItem.uploadedAt.slice(0, 10)}
                        </div>
                        <div className="truncate max-w-[140px]">
                          {docItem.uploadedBy} · {formatFileSize(docItem.fileSizeBytes)}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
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
                            <span className="text-[11px] text-slate-400 italic px-1">On file</span>
                          )}
                          {canDelete && (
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {filteredDocuments.length > 0 && (
          <LoadMoreBar
            shownCount={visibleDocuments.length}
            totalCount={filteredDocuments.length}
            itemLabel="documents"
            stepSize={30}
            onLoadMore={() => setVisibleLimit((prev) => prev + 30)}
            onShowAll={() => setVisibleLimit(filteredDocuments.length)}
          />
        )}
      </div>

      <DocumentUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUpload={onUploadDocument}
        assets={assets}
        contractors={contractors}
      />
    </div>
  );
};
