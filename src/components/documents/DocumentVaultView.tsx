import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  BellRing,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Download,
  Droplets,
  Eye,
  FileArchive,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  Flame,
  Folder,
  FolderOpen,
  Fuel,
  GitBranch,
  HardHat,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Receipt,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  DocumentCategory,
  DocumentEntityType,
  DocumentExpiryStatus,
  ExplicitAssetGroup,
} from '../../types';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_CATEGORY_OPTIONS,
  downloadComplianceDocumentsCsv,
  formatFileSize,
  getDocumentExpiryStatus,
} from '../../services/documentVaultService';
import {
  SFG20_VAULT_FOLDER_MAP,
  type Sfg20LegalReminderItem,
  type Sfg20VaultFolderDefinition,
  type VaultFolderGroupMode,
  type VaultFolderSummary,
  buildSfg20LegalReminders,
  buildVaultFolders,
  classifyDocumentToSfg20Folder,
  describeDocumentPlainEnglish,
  loadStoredVaultReminderLeadDays,
  saveStoredVaultReminderLeadDays,
} from '../../utils/sfg20DocumentVault';
import {
  downloadSingleVaultDocument,
  downloadVaultFolderZip,
  exportSfg20LegalGapReportPdf,
  previewSingleVaultDocument,
} from '../../utils/vaultDownloadHelpers';
import { renderExpiryBadge } from './EntityDocumentsPanel';
import { DocumentUploadModal, DocumentUploadPayload } from './DocumentUploadModal';
import { LoadMoreBar } from '../shared/LoadMoreBar';
import {
  VisualLifecyclePipeline,
  exportGenericPipelineCsv,
} from '../shared/VisualLifecyclePipeline';
import {
  COMPLIANCE_VAULT_STAGES,
  buildComplianceVaultPipeline,
  type VaultPipelineMeta,
} from '../../utils/siteWideVisualPipelines';

interface DocumentVaultViewProps {
  documents: ComplianceDocument[];
  assets: AssetItem[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  contractors: ContractorSupplier[];
  ppmRegimes?: AssetPpmRegime[];
  activeCompanyId?: string;
  activeCompanyName: string;
  canDelete?: boolean;
  isDemoMode?: boolean;
  initialTab?: VaultViewTab;
  onUploadDocument: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument: (doc: ComplianceDocument) => Promise<void> | void;
  onVerifyDocument?: (doc: ComplianceDocument) => Promise<void> | void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onChaseContractor?: (contractor: ContractorSupplier) => void;
}

export type VaultViewTab = 'pipeline' | 'folders' | 'files' | 'reminders';
type ExpiryFilter = 'all' | DocumentExpiryStatus;
type ReminderStatusFilter = 'all' | 'missing' | 'expired' | 'expiring_soon' | 'statutory_only';

interface UploadModalPrefill {
  entityType?: DocumentEntityType;
  asset?: AssetItem | null;
  contractor?: ContractorSupplier | null;
  category?: DocumentCategory;
  certificateType?: string;
  title?: string;
  building?: string;
  notes?: string;
  preselectedFile?: File | null;
  heading?: string;
  subheading?: string;
}

function getFolderIcon(folderId: string, accent: Sfg20VaultFolderDefinition['accent']) {
  switch (folderId) {
    case 'fire-life-safety':
      return Flame;
    case 'gas-heating-boilers':
      return Fuel;
    case 'electrical-fixed-wire':
      return Zap;
    case 'water-hygiene-l8':
      return Droplets;
    case 'lifting-fall-arrest':
      return ArrowUpDown;
    case 'hvac-fgas':
      return Wind;
    case 'asbestos-hs':
      return ShieldAlert;
    case 'contractors-rams-insurance':
      return HardHat;
    case 'commercial-pos-invoices':
      return Receipt;
    case 'om-manuals-warranties':
      return BookOpen;
    default:
      return accent === 'blue' ? Building2 : Folder;
  }
}

const ACCENT_ICON_STYLES: Record<Sfg20VaultFolderDefinition['accent'], string> = {
  rose: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-900',
  orange: 'bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 border-orange-200/80 dark:border-orange-900',
  blue: 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/80 dark:border-blue-900',
  sky: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/80 dark:border-sky-900',
  purple: 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border-purple-200/80 dark:border-purple-900',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-900',
  amber: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border-amber-200/80 dark:border-amber-900',
  indigo: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-900',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  teal: 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 border-teal-200/80 dark:border-teal-900',
};

export const DocumentVaultView: React.FC<DocumentVaultViewProps> = ({
  documents,
  assets,
  explicitGroups = [],
  aliasRules = [],
  contractors,
  ppmRegimes = [],
  activeCompanyId = 'default',
  activeCompanyName,
  canDelete = false,
  initialTab,
  onUploadDocument,
  onDeleteDocument,
  onVerifyDocument,
  onOpenAssetPassport,
  onOpenContractorPassport,
  onChaseContractor,
}) => {
  const [activeTab, setActiveTab] = useState<VaultViewTab>(initialTab || 'folders');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const vaultPipelineData = useMemo(
    () =>
      buildComplianceVaultPipeline({
        documents,
        assets,
        explicitGroups,
        aliasRules,
        contractors,
      }),
    [documents, assets, explicitGroups, aliasRules, contractors]
  );
  const [groupMode, setGroupMode] = useState<VaultFolderGroupMode>('sfg20');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [reminderFilter, setReminderFilter] = useState<ReminderStatusFilter>('all');
  const [leadDays, setLeadDays] = useState<30 | 60 | 90>(() =>
    loadStoredVaultReminderLeadDays(activeCompanyId)
  );
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadPrefill, setUploadPrefill] = useState<UploadModalPrefill>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [downloadingZipId, setDownloadingZipId] = useState<string | null>(null);
  const [isExportingGapPdf, setIsExportingGapPdf] = useState(false);
  const [isDraggingIntoFolder, setIsDraggingIntoFolder] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(30);
  const folderDropInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLeadDays(loadStoredVaultReminderLeadDays(activeCompanyId));
  }, [activeCompanyId]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleChangeLeadDays = (days: 30 | 60 | 90) => {
    setLeadDays(days);
    saveStoredVaultReminderLeadDays(days, activeCompanyId);
  };

  // O(1) indexed maps avoid linear `.find()` scans per document row on every render
  const { assetById, assetByCode, contractorById, contractorByLowerName } = useMemo(() => {
    const aById = new Map<string, AssetItem>();
    const aByCode = new Map<string, AssetItem>();
    for (const a of assets) {
      aById.set(a.id, a);
      if (a.assetCode) aByCode.set(a.assetCode.trim().toLowerCase(), a);
    }
    const cById = new Map<string, ContractorSupplier>();
    const cByName = new Map<string, ContractorSupplier>();
    for (const c of contractors) {
      cById.set(c.id, c);
      if (c.companyName) cByName.set(c.companyName.trim().toLowerCase(), c);
    }
    return {
      assetById: aById,
      assetByCode: aByCode,
      contractorById: cById,
      contractorByLowerName: cByName,
    };
  }, [assets, contractors]);

  const legalSummary = useMemo(
    () =>
      buildSfg20LegalReminders({
        assets,
        ppmRegimes,
        documents,
        contractors,
        leadDays,
      }),
    [assets, ppmRegimes, documents, contractors, leadDays]
  );

  const allFolders = useMemo(
    () => buildVaultFolders(groupMode, documents, assets, legalSummary.reminders),
    [groupMode, documents, assets, legalSummary.reminders]
  );

  const selectedFolder = useMemo<VaultFolderSummary | null>(() => {
    if (!selectedFolderId) return null;
    return allFolders.find((f) => f.id === selectedFolderId) || null;
  }, [allFolders, selectedFolderId]);

  // Reset selected folder cleanly when changing grouping mode
  const handleChangeGroupMode = (mode: VaultFolderGroupMode) => {
    setGroupMode(mode);
    setSelectedFolderId(null);
  };

  const totalVaultBytes = useMemo(
    () => documents.reduce((sum, d) => sum + (d.fileSizeBytes || 0), 0),
    [documents]
  );

  const buildings = useMemo(() => {
    const set = new Set<string>();
    documents.forEach((d) => {
      if (d.building?.trim()) set.add(d.building.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [documents]);

  const matchesSearch = (doc: ComplianceDocument, q: string): boolean => {
    if (!q) return true;
    const haystack = [
      doc.title,
      doc.certificateType,
      doc.certificateNumber,
      doc.assetCode,
      doc.building,
      doc.contractorName,
      doc.fileName,
      doc.uploadedBy,
      doc.notes,
      describeDocumentPlainEnglish(doc),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  };

  const filteredFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allFolders;
    return allFolders.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.whatIsInside.toLowerCase().includes(q) ||
        f.legislation.toLowerCase().includes(q) ||
        f.sfg20Badge.toLowerCase().includes(q) ||
        f.documents.some((d) => matchesSearch(d, q))
    );
  }, [allFolders, searchQuery]);

  const selectedFolderDocs = useMemo(() => {
    if (!selectedFolder) return [];
    const q = searchQuery.trim().toLowerCase();
    return selectedFolder.documents.filter((d) => matchesSearch(d, q));
  }, [selectedFolder, searchQuery]);

  const selectedFolderReminders = useMemo(() => {
    if (!selectedFolder) return [];
    if (groupMode === 'sfg20') {
      return legalSummary.reminders.filter((r) => r.folderId === selectedFolder.id);
    }
    if (groupMode === 'building') {
      if (selectedFolder.id === 'bldg-estate-wide') {
        return legalSummary.reminders.filter((r) => !(r.building || '').trim());
      }
      return legalSummary.reminders.filter(
        (r) => (r.building || '').trim().toLowerCase() === selectedFolder.title.toLowerCase()
      );
    }
    return legalSummary.reminders.filter(
      (r) => r.suggestedCategory === selectedFolder.defaultCategory
    );
  }, [selectedFolder, groupMode, legalSummary.reminders]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (expiryFilter !== 'all' && getDocumentExpiryStatus(d.expiryDate) !== expiryFilter) {
        return false;
      }
      if (buildingFilter !== 'all' && (d.building || '') !== buildingFilter) return false;
      return matchesSearch(d, q);
    });
  }, [documents, searchQuery, categoryFilter, expiryFilter, buildingFilter]);

  const filteredReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return legalSummary.reminders.filter((r) => {
      if (reminderFilter === 'missing' && r.status !== 'missing') return false;
      if (reminderFilter === 'expired' && r.status !== 'expired') return false;
      if (reminderFilter === 'expiring_soon' && r.status !== 'expiring_soon') return false;
      if (reminderFilter === 'statutory_only' && r.sfg20Tier !== 'Statutory') return false;
      if (q) {
        const hay = [
          r.requiredDocumentTitle,
          r.legislation,
          r.sfg20Code,
          r.reasonDetail,
          r.building,
          r.asset?.assetCode,
          r.asset?.assetDescription,
          r.contractor?.companyName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [legalSummary.reminders, reminderFilter, searchQuery]);

  useEffect(() => {
    setVisibleLimit(30);
  }, [searchQuery, categoryFilter, expiryFilter, buildingFilter, activeTab]);

  const visibleDocuments = useMemo(
    () => filteredDocuments.slice(0, visibleLimit),
    [filteredDocuments, visibleLimit]
  );

  const resolveLinkedAsset = (docItem: ComplianceDocument): AssetItem | undefined =>
    (docItem.assetId ? assetById.get(docItem.assetId) : undefined) ||
    (docItem.assetCode ? assetByCode.get(docItem.assetCode.trim().toLowerCase()) : undefined);

  const resolveLinkedContractor = (docItem: ComplianceDocument): ContractorSupplier | undefined =>
    (docItem.contractorId ? contractorById.get(docItem.contractorId) : undefined) ||
    (docItem.contractorName
      ? contractorByLowerName.get(docItem.contractorName.trim().toLowerCase())
      : undefined);

  const openUploadModal = (prefill: UploadModalPrefill = {}) => {
    setUploadPrefill(prefill);
    setIsUploadOpen(true);
  };

  const openUploadForFolder = (folder: VaultFolderSummary, droppedFile?: File | null) => {
    const isContractorFolder =
      folder.id === 'contractors-rams-insurance' ||
      folder.defaultCategory === 'insurance' ||
      folder.defaultCategory === 'rams' ||
      folder.defaultCategory === 'accreditation';

    openUploadModal({
      entityType: isContractorFolder ? 'contractor' : 'asset',
      category: folder.defaultCategory,
      certificateType: folder.defaultCertificateType,
      building: folder.defaultBuilding,
      preselectedFile: droppedFile || null,
      heading: `Upload to ${folder.title}`,
      subheading: `${folder.sfg20Badge} · ${folder.legislation}`,
    });
  };

  const openUploadForReminder = (reminder: Sfg20LegalReminderItem) => {
    const isContractorDoc =
      !reminder.asset &&
      (Boolean(reminder.contractor) ||
        reminder.suggestedCategory === 'insurance' ||
        reminder.suggestedCategory === 'rams');
    openUploadModal({
      entityType: isContractorDoc ? 'contractor' : 'asset',
      asset: reminder.asset || null,
      contractor: reminder.contractor || null,
      category: reminder.suggestedCategory,
      certificateType: reminder.suggestedCertificateType,
      title: reminder.requiredDocumentTitle,
      building: reminder.building || reminder.asset?.building,
      notes: `${reminder.sfg20Code} · ${reminder.legislation}`,
      heading:
        reminder.status === 'missing'
          ? 'Upload Missing SFG20 Statutory Certificate'
          : 'Upload Renewed Compliance Certificate',
      subheading: `${reminder.sfg20Tier} (${reminder.sfg20Code}) · ${reminder.legislation}`,
    });
  };

  const handleDelete = async (docItem: ComplianceDocument) => {
    setDeletingId(docItem.id);
    try {
      await onDeleteDocument(docItem);
      setToastMessage(`Removed "${docItem.title}" from the Compliance Vault.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadFile = async (docItem: ComplianceDocument) => {
    setDownloadingDocId(docItem.id);
    try {
      const linked = resolveLinkedAsset(docItem);
      await downloadSingleVaultDocument(docItem, activeCompanyName, linked);
      setToastMessage(`Downloaded "${docItem.title}".`);
    } catch {
      setToastMessage('Unable to download file — please try again.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handlePreviewFile = async (docItem: ComplianceDocument) => {
    setDownloadingDocId(docItem.id);
    try {
      const linked = resolveLinkedAsset(docItem);
      await previewSingleVaultDocument(docItem, activeCompanyName, linked);
    } catch {
      setToastMessage('Unable to open file preview — check pop-up blocker settings.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleDownloadFolderZip = async (
    zipKey: string,
    folderTitle: string,
    docsToZip: ComplianceDocument[],
    organizeSubfolders: boolean
  ) => {
    if (docsToZip.length === 0) {
      setToastMessage(`No files inside "${folderTitle}" yet to bundle.`);
      return;
    }
    setDownloadingZipId(zipKey);
    try {
      const res = await downloadVaultFolderZip({
        folderTitle,
        documents: docsToZip,
        companyName: activeCompanyName,
        assets,
        organizeSubfolders,
      });
      setToastMessage(`Downloaded ${res.zipFilename} (${res.fileCount} files + SFG20 audit CSV).`);
    } catch {
      setToastMessage('Failed to generate ZIP archive — please try again.');
    } finally {
      setDownloadingZipId(null);
    }
  };

  const handleExportGapReport = async () => {
    setIsExportingGapPdf(true);
    try {
      await exportSfg20LegalGapReportPdf(legalSummary, filteredReminders, activeCompanyName);
      setToastMessage('Exported SFG20 Legal Paperwork & Gap Report PDF.');
    } catch {
      setToastMessage('Unable to export Legal Gap Report PDF.');
    } finally {
      setIsExportingGapPdf(false);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setExpiryFilter('all');
    setBuildingFilter('all');
  };

  const totalActionableReminders =
    legalSummary.missingCount + legalSummary.expiredCount + legalSummary.expiringCount;
  const criticalReminderCount = legalSummary.missingCount + legalSummary.expiredCount;

  // Radial ring math for SFG20 Red Coverage KPI
  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (legalSummary.statutoryCoveragePct / 100) * ringCircumference;

  return (
    <div className="space-y-4">
      {/* Inline feedback toast */}
      {toastMessage && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium flex items-center justify-between gap-3 shadow-sm border border-slate-800 dark:border-slate-700"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white text-[11px] font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Clean Minimalist Header */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{activeCompanyName} · SFG20 Statutory &amp; Mandatory Evidence</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white mt-0.5">
            Compliance Certificate &amp; Document Vault
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 max-w-2xl">
            Organised into UK SFG20 folders with plain-English guidance, automated legal upload
            reminders, and 1-click file &amp; ZIP audit downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={downloadingZipId === 'all' || documents.length === 0}
            onClick={() =>
              handleDownloadFolderZip('all', 'Complete_Vault', documents, true)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            {downloadingZipId === 'all' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileArchive className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            )}
            <span>Download All (.zip)</span>
          </button>

          <button
            type="button"
            onClick={() => downloadComplianceDocumentsCsv(filteredDocuments, activeCompanyName)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>CSV Index</span>
          </button>

          <button
            type="button"
            onClick={() => openUploadModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Upload Files</span>
          </button>
        </div>
      </div>

      {/* 4 SFG20 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* KPI 1: SFG20 Red Statutory Coverage */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('reminders');
            setReminderFilter('statutory_only');
          }}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] dark:text-slate-400">
              SFG20 Red Coverage
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white mt-1">
              {legalSummary.statutoryCoveragePct}%
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate">
              {legalSummary.statutoryAssetsCovered} of {legalSummary.statutoryAssetsTotal} statutory
              assets covered
            </div>
          </div>
          <svg className="w-10 h-10 shrink-0 -rotate-90" viewBox="0 0 38 38" aria-hidden="true">
            <circle
              cx="19"
              cy="19"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              className="text-slate-100 dark:text-slate-800"
            />
            <circle
              cx="19"
              cy="19"
              r={ringRadius}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              strokeLinecap="round"
              className={
                legalSummary.statutoryCoveragePct >= 90
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : legalSummary.statutoryCoveragePct >= 70
                  ? 'text-amber-500'
                  : 'text-rose-600'
              }
            />
          </svg>
        </button>

        {/* KPI 2: Missing Legal Certs */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('reminders');
            setReminderFilter(legalSummary.missingCount > 0 ? 'missing' : 'all');
          }}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            legalSummary.missingCount > 0
              ? 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900/70 hover:border-rose-300'
              : 'bg-white dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] dark:text-slate-400">
            <span>Missing Legal Certs</span>
            <ShieldAlert
              className={`w-4 h-4 ${
                legalSummary.missingCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            />
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              legalSummary.missingCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[#111827] dark:text-white'
            }`}
          >
            {legalSummary.missingCount}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
            {legalSummary.missingCount > 0
              ? 'Upload statutory evidence now'
              : 'Zero statutory gaps detected'}
          </div>
        </button>

        {/* KPI 3: Expired & Expiring Soon */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('reminders');
            setReminderFilter(legalSummary.expiredCount > 0 ? 'expired' : 'expiring_soon');
          }}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            legalSummary.expiredCount > 0
              ? 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-900/70 hover:border-rose-300'
              : legalSummary.expiringCount > 0
              ? 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-900/70 hover:border-amber-300'
              : 'bg-white dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] dark:text-slate-400">
            <span>Expiring ≤ {leadDays}d</span>
            <CalendarClock
              className={`w-4 h-4 ${
                legalSummary.expiredCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : legalSummary.expiringCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-400'
              }`}
            />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                legalSummary.expiringCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#111827] dark:text-white'
              }`}
            >
              {legalSummary.expiringCount}
            </span>
            {legalSummary.expiredCount > 0 && (
              <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                +{legalSummary.expiredCount} expired
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
            Active {leadDays}-day renewal alert window
          </div>
        </button>

        {/* KPI 4: Total Files & Size */}
        <button
          type="button"
          onClick={() => setActiveTab('files')}
          className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[#6B7280] dark:text-slate-400">
            <span>Total Files &amp; Size</span>
            <FileCheck2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white mt-1">
            {documents.length}
          </div>
          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
            {formatFileSize(totalVaultBytes)} stored · 100% downloadable
          </div>
        </button>
      </div>

      {/* SFG20 Statutory Upload Reminders Callout Banner */}
      {totalActionableReminders > 0 && (
        <div
          className={`rounded-xl bg-white dark:bg-slate-900 border p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            criticalReminderCount > 0
              ? 'border-rose-200 dark:border-rose-900/80 border-l-4 border-l-rose-600'
              : 'border-amber-200 dark:border-amber-900/80 border-l-4 border-l-amber-500'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                criticalReminderCount > 0
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
              }`}
            >
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#111827] dark:text-white">
                SFG20 Statutory Upload Reminders — {totalActionableReminders} legal paperwork{' '}
                {totalActionableReminders === 1 ? 'item requires' : 'items require'} attention
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                {legalSummary.missingCount > 0 && (
                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                    {legalSummary.missingCount} missing statutory cert
                    {legalSummary.missingCount === 1 ? '' : 's'}
                  </span>
                )}
                {legalSummary.missingCount > 0 &&
                  (legalSummary.expiredCount > 0 || legalSummary.expiringCount > 0) &&
                  ' · '}
                {legalSummary.expiredCount > 0 && (
                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                    {legalSummary.expiredCount} expired
                  </span>
                )}
                {legalSummary.expiredCount > 0 && legalSummary.expiringCount > 0 && ' · '}
                {legalSummary.expiringCount > 0 && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    {legalSummary.expiringCount} expiring within {leadDays} days
                  </span>
                )}
                {' · '}Synced automatically to Home Morning Triage &amp; Action Inbox.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('reminders');
                setReminderFilter('all');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer"
            >
              View Legal Reminders ({totalActionableReminders})
            </button>
            {legalSummary.reminders[0] && (
              <button
                type="button"
                onClick={() => openUploadForReminder(legalSummary.reminders[0])}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
              >
                Upload Next Required
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Mode Switcher & Search Toolbar */}
      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        {/* 4-Tab Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Document Vault views"
          className="inline-flex items-center flex-wrap rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-1 border border-[#E5E7EB] dark:border-slate-800"
        >
          <button
            id="vault-tab-pipeline"
            type="button"
            role="tab"
            aria-selected={activeTab === 'pipeline'}
            onClick={() => setActiveTab('pipeline')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'pipeline'
                ? 'bg-[#111827] dark:bg-teal-600 text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Compliance Pipeline</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'folders'}
            onClick={() => setActiveTab('folders')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'folders'
                ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Folder View</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'files'}
            onClick={() => setActiveTab('files')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'files'
                ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>All Files ({documents.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reminders'}
            onClick={() => setActiveTab('reminders')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'reminders'
                ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-xs'
                : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Legal Reminders</span>
            {totalActionableReminders > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  criticalReminderCount > 0
                    ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                }`}
              >
                {totalActionableReminders}
              </span>
            )}
          </button>
        </div>

        {/* Folder Grouping Switcher (only on Folder View) */}
        {activeTab === 'folders' && (
          <div className="inline-flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400 hidden sm:inline">
              Group by:
            </span>
            <div className="inline-flex rounded-lg border border-[#E5E7EB] dark:border-slate-700 overflow-hidden text-xs">
              {(
                [
                  { id: 'sfg20', label: 'SFG20 Discipline' },
                  { id: 'building', label: 'Building / Site' },
                  { id: 'category', label: 'Document Type' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleChangeGroupMode(opt.id)}
                  className={`px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                    groupMode === opt.id
                      ? 'bg-[#111827] dark:bg-teal-600 text-white'
                      : 'bg-white dark:bg-slate-950 text-[#6B7280] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search Input (hidden on Pipeline which has its own built-in search) */}
        {activeTab !== 'pipeline' && (
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'folders'
                  ? 'Filter folders, legislation or files...'
                  : activeTab === 'reminders'
                  ? 'Search legislation, asset, certificate...'
                  : 'Search file title, ref #, asset, contractor...'
              }
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-teal-500"
            />
          </div>
        )}
      </div>

      {/* =====================================================================
          TAB 0: STATUTORY COMPLIANCE VISUAL PIPELINE (5 STAGES · SINGLE & GROUPED)
      ====================================================================== */}
      {activeTab === 'pipeline' && (
        <VisualLifecyclePipeline<VaultPipelineMeta>
          id="compliance-vault-visual-pipeline"
          title="Statutory Compliance Vault Pipeline — Single & Grouped Certificates"
          subtitle="Track every legal certificate from SFG20 statutory rule & 60-day reminder through inspection upload, expiry gate, and SHA-256 verification"
          tableHeading="All Statutory & Compliance Certificates by Stage"
          columnLabels={{
            entity: 'Certificate / Asset or Group',
            owner: 'Issuing Body / Contractor',
            paperwork: 'Folder & Verification',
            value: 'Expiry Countdown',
          }}
          stageDefinitions={COMPLIANCE_VAULT_STAGES}
          rows={vaultPipelineData.rows}
          filterTabs={vaultPipelineData.filterTabs}
          exportCsvFilename="compliance-vault-pipeline.csv"
          emptyTitle="No compliance certificates match this filter"
          emptyDescription="Upload a certificate or switch back to All records."
          onRowAssetChipClick={(row) => {
            if (row.meta.asset && onOpenAssetPassport) {
              onOpenAssetPassport(row.meta.asset);
            }
          }}
          onRowOwnerClick={(row) => {
            if (row.meta.contractor && onOpenContractorPassport) {
              onOpenContractorPassport(row.meta.contractor);
            }
          }}
          onStageNodeClick={(row) => {
            void previewSingleVaultDocument(row.meta.document, activeCompanyName);
          }}
          onNextActionClick={(row) => {
            const actionId = row.nextAction.id;
            const doc = row.meta.document;
            if (actionId === 'upload_renewed') {
              setUploadPrefill({
                entityType: doc.entityType,
                asset: row.meta.asset || null,
                contractor: row.meta.contractor || null,
                category: doc.category,
                certificateType: doc.certificateType,
                title: doc.title,
                building: doc.building,
                heading: 'Upload Renewed Certificate',
                subheading: `Replacing ${doc.title} (${doc.fileName})`,
              });
              setIsUploadOpen(true);
              return;
            }
            if (actionId === 'verify_doc' && onVerifyDocument) {
              void onVerifyDocument(doc);
              setToastMessage(`Verified and sealed "${doc.title}" in the Compliance Vault.`);
              return;
            }
            void previewSingleVaultDocument(doc, activeCompanyName);
          }}
        />
      )}

      {/* =====================================================================
          TAB 1: SFG20 FOLDER VIEW (GRID OR SPLIT FOLDER CONTENTS INSPECTOR)
      ====================================================================== */}
      {activeTab === 'folders' && !selectedFolder && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredFolders.map((folder) => {
            const Icon = getFolderIcon(folder.id, folder.accent);
            const hasCritical = folder.missingCount > 0 || folder.expiredCount > 0;
            const hasWarning = !hasCritical && folder.expiringCount > 0;

            return (
              <div
                key={folder.id}
                className="group rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between p-4 shadow-2xs"
              >
                <div className="space-y-2.5">
                  {/* Top row: Icon + SFG20 Tier Badge + Exception pill */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${ACCENT_ICON_STYLES[folder.accent]}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280] dark:text-slate-400 truncate">
                          {folder.sfg20Badge}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedFolderId(folder.id)}
                          className="text-sm font-bold text-[#111827] dark:text-white hover:underline text-left truncate block max-w-full cursor-pointer"
                        >
                          {folder.title}
                        </button>
                      </div>
                    </div>

                    {hasCritical ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                        {folder.missingCount > 0
                          ? `${folder.missingCount} Missing`
                          : `${folder.expiredCount} Expired`}
                      </span>
                    ) : hasWarning ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        {folder.expiringCount} Expiring
                      </span>
                    ) : folder.documents.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        Compliant
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                        0 Files
                      </span>
                    )}
                  </div>

                  {/* Plain-English "What belongs in this folder" */}
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 leading-relaxed line-clamp-2">
                    {folder.whatIsInside}
                  </p>
                </div>

                {/* Folder Metadata & Quick Actions Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-slate-400">
                    <span className="font-semibold text-[#111827] dark:text-slate-200">
                      {folder.documents.length}
                    </span>{' '}
                    {folder.documents.length === 1 ? 'file' : 'files'}
                    {folder.totalBytes > 0 ? ` · ${formatFileSize(folder.totalBytes)}` : ''}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={folder.documents.length === 0 || downloadingZipId === folder.id}
                      onClick={() =>
                        handleDownloadFolderZip(folder.id, folder.title, folder.documents, false)
                      }
                      title="Download all files in this folder as a ZIP archive"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#111827] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {downloadingZipId === folder.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      <span>ZIP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openUploadForFolder(folder)}
                      title={`Upload document directly into ${folder.title}`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#111827] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <UploadCloud className="w-3 h-3" />
                      <span>Upload</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedFolderId(folder.id)}
                      className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
                    >
                      <span>Open</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          TAB 1B: SPLIT-PANE FOLDER CONTENTS INSPECTOR
      ====================================================================== */}
      {activeTab === 'folders' && selectedFolder && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Persistent Folder Tree */}
          <aside className="lg:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>Vault Folders</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                All Grid
              </button>
            </div>
            <div className="p-1.5 space-y-0.5 max-h-[620px] overflow-y-auto">
              {allFolders.map((folder) => {
                const Icon = getFolderIcon(folder.id, folder.accent);
                const isSelected = folder.id === selectedFolder.id;
                const hasRed = folder.missingCount > 0 || folder.expiredCount > 0;
                const hasAmber = !hasRed && folder.expiringCount > 0;

                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#111827] dark:bg-teal-600 text-white'
                        : 'text-[#111827] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <span className="text-xs font-medium truncate">{folder.shortTitle}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {hasRed && (
                        <span
                          className="w-2 h-2 rounded-full bg-rose-500"
                          title="Missing or expired statutory certificates"
                        />
                      )}
                      {hasAmber && (
                        <span
                          className="w-2 h-2 rounded-full bg-amber-400"
                          title="Certificates expiring soon"
                        />
                      )}
                      <span
                        className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {folder.documents.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Pane: Selected Folder Header, Dropzone, Missing Legal Gaps & File Rows */}
          <div className="lg:col-span-9 space-y-3.5">
            {/* Folder Header Card */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setSelectedFolderId(null)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>All Folders</span>
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">/</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200">
                      {selectedFolder.sfg20Badge}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#111827] dark:text-white">
                    {selectedFolder.title}
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400">
                    <span className="font-semibold text-[#111827] dark:text-slate-200">
                      What belongs here:{' '}
                    </span>
                    {selectedFolder.whatIsInside}
                  </p>
                  <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    UK Legislation / Standard:{' '}
                    <span className="font-medium text-[#111827] dark:text-slate-300">
                      {selectedFolder.legislation}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={
                      selectedFolder.documents.length === 0 ||
                      downloadingZipId === selectedFolder.id
                    }
                    onClick={() =>
                      handleDownloadFolderZip(
                        selectedFolder.id,
                        selectedFolder.title,
                        selectedFolder.documents,
                        false
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    {downloadingZipId === selectedFolder.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileArchive className="w-3.5 h-3.5" />
                    )}
                    <span>Download Folder (.zip)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openUploadForFolder(selectedFolder)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload to Folder</span>
                  </button>
                </div>
              </div>

              {/* Inline Drag-and-Drop Auto-Tagging Strip */}
              <input
                ref={folderDropInputRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] || null;
                  e.target.value = '';
                  if (chosen) openUploadForFolder(selectedFolder, chosen);
                }}
              />
              <div
                onClick={() => folderDropInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingIntoFolder(true);
                }}
                onDragLeave={() => setIsDraggingIntoFolder(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingIntoFolder(false);
                  const dropped = e.dataTransfer.files?.[0] || null;
                  if (dropped) openUploadForFolder(selectedFolder, dropped);
                }}
                className={`px-4 py-2.5 rounded-lg border border-dashed flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  isDraggingIntoFolder
                    ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-950/60 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
                  <UploadCloud className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>
                    <span className="font-semibold text-[#111827] dark:text-slate-200">
                      Drag &amp; drop a PDF or certificate photo here
                    </span>{' '}
                    to auto-file directly into <span className="font-medium">{selectedFolder.title}</span>
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                  Browse file
                </span>
              </div>
            </div>

            {/* Inline Folder Legal Reminders Strip (if this folder has missing/expired legal paperwork) */}
            {selectedFolderReminders.length > 0 && (
              <div className="rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-rose-800 dark:text-rose-300 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {selectedFolderReminders.length} SFG20 Legal Paperwork Reminder
                      {selectedFolderReminders.length === 1 ? '' : 's'} in this folder
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('reminders')}
                    className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                  >
                    Open full Gap Tracker →
                  </button>
                </div>
                <div className="divide-y divide-rose-200/60 dark:divide-rose-900/60">
                  {selectedFolderReminders.slice(0, 3).map((rem) => (
                    <div
                      key={rem.id}
                      className="py-2 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              rem.status === 'expiring_soon'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                            }`}
                          >
                            {rem.status === 'missing'
                              ? 'Missing Cert'
                              : rem.status === 'expired'
                              ? 'Expired'
                              : `Due in ${rem.daysDelta ?? 0}d`}
                          </span>
                          <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                            {rem.requiredDocumentTitle}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5">
                          {rem.reasonDetail}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openUploadForReminder(rem)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#111827] dark:bg-rose-600 hover:bg-slate-800 text-white shrink-0 cursor-pointer"
                      >
                        Upload Certificate
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Folder Contents File List */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
              {selectedFolderDocs.length === 0 ? (
                <div className="p-10 text-center space-y-2.5">
                  <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="text-sm font-semibold text-[#111827] dark:text-white">
                    No documents filed in {selectedFolder.title} yet
                  </div>
                  <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
                    {selectedFolder.whatIsInside}
                  </p>
                  <button
                    type="button"
                    onClick={() => openUploadForFolder(selectedFolder)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload First Document</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedFolderDocs.map((docItem) => {
                    const linkedAsset = resolveLinkedAsset(docItem);
                    const linkedContractor = resolveLinkedContractor(docItem);
                    const isBusy = downloadingDocId === docItem.id;

                    return (
                      <div
                        key={docItem.id}
                        className="p-3.5 sm:px-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                            {docItem.contentType?.startsWith('image/') ? (
                              <ImageIcon className="w-4 h-4" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-white truncate">
                                {docItem.title}
                              </span>
                              {docItem.outcome && docItem.outcome !== 'N/A' && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                    docItem.outcome === 'Pass'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                      : docItem.outcome === 'Fail'
                                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  {docItem.outcome}
                                </span>
                              )}
                              {renderExpiryBadge(docItem.expiryDate)}
                            </div>

                            {/* Plain-English "What It Is" description */}
                            <div className="text-xs text-[#6B7280] dark:text-slate-400">
                              {describeDocumentPlainEnglish(docItem)}
                            </div>

                            {/* Linked Entity Chips & Metadata */}
                            <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#6B7280] dark:text-slate-400">
                              {linkedAsset && onOpenAssetPassport ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenAssetPassport(linkedAsset)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 font-mono font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Building2 className="w-3 h-3" />
                                  <span>{linkedAsset.assetCode}</span>
                                </button>
                              ) : docItem.assetCode ? (
                                <span className="px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 font-mono font-semibold text-[#111827] dark:text-slate-200">
                                  {docItem.assetCode}
                                </span>
                              ) : null}

                              {linkedContractor && onOpenContractorPassport ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenContractorPassport(linkedContractor)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200 font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Users className="w-3 h-3" />
                                  <span>{linkedContractor.companyName}</span>
                                </button>
                              ) : docItem.contractorName ? (
                                <span className="px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200">
                                  {docItem.contractorName}
                                </span>
                              ) : null}

                              {docItem.building && <span>{docItem.building}</span>}
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                {(docItem.uploadedAt || '').slice(0, 10)}
                              </span>
                              <span>·</span>
                              <span>{formatFileSize(docItem.fileSizeBytes)}</span>
                            </div>
                          </div>
                        </div>

                        {/* 1-Click Preview, Download & Delete */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePreviewFile(docItem)}
                            title="Preview document in new tab"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDownloadFile(docItem)}
                            title="Download document file"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>Download</span>
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === docItem.id}
                              onClick={() => handleDelete(docItem)}
                              title="Delete document"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: ALL FILES REGISTER TABLE (100% DOWNLOADABLE)
      ====================================================================== */}
      {activeTab === 'files' && (
        <div className="space-y-3">
          {/* Secondary Filters */}
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
              className="px-2.5 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
            >
              <option value="all">All Document Types</option>
              {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            <select
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value as ExpiryFilter)}
              className="px-2.5 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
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
                className="px-2.5 py-1.5 text-xs bg-[#F8F9FA] dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200"
              >
                <option value="all">All Buildings</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}

            {(searchQuery || categoryFilter !== 'all' || expiryFilter !== 'all' || buildingFilter !== 'all') && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}

            <div className="ml-auto text-[11px] text-[#6B7280] dark:text-slate-400 font-mono tabular-nums">
              Showing {filteredDocuments.length} of {documents.length} files
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {filteredDocuments.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-semibold text-[#111827] dark:text-slate-100">
                  No compliance documents match your filters
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400">
                  Upload statutory certificates, contractor RAMS, insurance PDFs, or O&amp;M manuals
                  to build your audit-ready vault.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[11px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Document &amp; What It Is</th>
                      <th className="px-3 py-2.5 font-semibold">SFG20 Folder</th>
                      <th className="px-3 py-2.5 font-semibold">Linked Record</th>
                      <th className="px-3 py-2.5 font-semibold">Expiry</th>
                      <th className="px-3 py-2.5 font-semibold">Uploaded</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {visibleDocuments.map((docItem) => {
                      const linkedAsset = resolveLinkedAsset(docItem);
                      const linkedContractor = resolveLinkedContractor(docItem);
                      const sfgFolderId = classifyDocumentToSfg20Folder(docItem, linkedAsset);
                      const sfgFolderDef = SFG20_VAULT_FOLDER_MAP[sfgFolderId];
                      const isBusy = downloadingDocId === docItem.id;

                      return (
                        <tr
                          key={docItem.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-start gap-2 max-w-[260px]">
                              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                                {docItem.contentType?.startsWith('image/') ? (
                                  <ImageIcon className="w-3.5 h-3.5" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#111827] dark:text-slate-100 truncate">
                                  {docItem.title}
                                </div>
                                <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                                  {describeDocumentPlainEnglish(docItem)}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setGroupMode('sfg20');
                                setSelectedFolderId(sfgFolderId);
                                setActiveTab('folders');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[11px] font-semibold text-[#111827] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Folder className="w-3 h-3 text-slate-500" />
                              <span>{sfgFolderDef.shortTitle}</span>
                            </button>
                            <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate max-w-[140px]">
                              {DOCUMENT_CATEGORY_LABELS[docItem.category]}
                              {docItem.outcome && docItem.outcome !== 'N/A'
                                ? ` · ${docItem.outcome}`
                                : ''}
                            </div>
                          </td>

                          <td className="px-3 py-2.5">
                            {linkedAsset && onOpenAssetPassport ? (
                              <button
                                type="button"
                                onClick={() => onOpenAssetPassport(linkedAsset)}
                                className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                              >
                                <Building2 className="w-3 h-3 shrink-0" />
                                <span>{linkedAsset.assetCode}</span>
                              </button>
                            ) : docItem.assetCode ? (
                              <span className="font-mono font-semibold text-[#111827] dark:text-slate-200 whitespace-nowrap">
                                {docItem.assetCode}
                              </span>
                            ) : linkedContractor && onOpenContractorPassport ? (
                              <button
                                type="button"
                                onClick={() => onOpenContractorPassport(linkedContractor)}
                                className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer max-w-[150px] truncate"
                              >
                                <Users className="w-3 h-3 shrink-0" />
                                <span className="truncate">{linkedContractor.companyName}</span>
                              </button>
                            ) : docItem.contractorName ? (
                              <span className="font-medium text-[#111827] dark:text-slate-200 truncate block max-w-[150px]">
                                {docItem.contractorName}
                              </span>
                            ) : (
                              <span className="text-slate-400">Estate-wide</span>
                            )}
                            {docItem.building && (
                              <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate max-w-[150px]">
                                {docItem.building}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {renderExpiryBadge(docItem.expiryDate) || (
                              <span className="text-[11px] text-slate-400">No expiry</span>
                            )}
                          </td>

                          <td className="px-3 py-2.5 text-[11px] text-[#6B7280] dark:text-slate-400 whitespace-nowrap">
                            <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {(docItem.uploadedAt || '').slice(0, 10)}
                            </div>
                            <div className="truncate max-w-[115px]">
                              {formatFileSize(docItem.fileSizeBytes)}
                            </div>
                          </td>

                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handlePreviewFile(docItem)}
                                title="Preview document"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Preview</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDownloadFile(docItem)}
                                title="Download document"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3" />
                                )}
                                <span>Download</span>
                              </button>
                              {canDelete && (
                                <button
                                  type="button"
                                  disabled={deletingId === docItem.id}
                                  onClick={() => handleDelete(docItem)}
                                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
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
        </div>
      )}

      {/* =====================================================================
          TAB 3: SFG20 LEGAL PAPERWORK REMINDERS & GAP TRACKER
      ====================================================================== */}
      {activeTab === 'reminders' && (
        <div className="space-y-3.5">
          {/* Reminder Filter Bar & Configurable Lead Window */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All Required (${legalSummary.reminders.length})` },
                  { id: 'missing', label: `Missing Cert (${legalSummary.missingCount})` },
                  { id: 'expired', label: `Expired (${legalSummary.expiredCount})` },
                  {
                    id: 'expiring_soon',
                    label: `Expiring ≤ ${leadDays}d (${legalSummary.expiringCount})`,
                  },
                  { id: 'statutory_only', label: 'SFG20 Red Only' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setReminderFilter(pill.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    reminderFilter === pill.id
                      ? 'bg-[#111827] dark:bg-teal-600 text-white'
                      : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280] dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                  Remind me before expiry:
                </span>
                <div className="inline-flex rounded-lg border border-[#E5E7EB] dark:border-slate-700 overflow-hidden text-xs">
                  {([30, 60, 90] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleChangeLeadDays(days)}
                      className={`px-2.5 py-1 font-semibold tabular-nums cursor-pointer transition-colors ${
                        leadDays === days
                          ? 'bg-[#111827] dark:bg-teal-600 text-white'
                          : 'bg-white dark:bg-slate-950 text-[#6B7280] dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isExportingGapPdf || filteredReminders.length === 0}
                onClick={handleExportGapReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 disabled:opacity-45 cursor-pointer"
              >
                {isExportingGapPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Export Legal Gap Report (PDF)</span>
              </button>
            </div>
          </div>

          {/* Reminder Rows */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden">
            {filteredReminders.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <div className="text-sm font-bold text-[#111827] dark:text-white">
                  All legally required SFG20 certificates are up to date
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
                  No missing statutory certificates, expired records, or renewals due within the
                  next {leadDays} days match this filter.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReminders.map((rem) => {
                  const isCritical = rem.status === 'missing' || rem.status === 'expired';
                  const folderDef = SFG20_VAULT_FOLDER_MAP[rem.folderId];

                  return (
                    <div
                      key={rem.id}
                      className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        isCritical
                          ? 'border-l-[3px] border-l-rose-600'
                          : 'border-l-[3px] border-l-amber-500'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                              rem.status === 'missing'
                                ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                                : rem.status === 'expired'
                                ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {rem.status === 'missing'
                              ? 'MISSING CERT'
                              : rem.status === 'expired'
                              ? `EXPIRED ${Math.abs(rem.daysDelta || 0)}D AGO`
                              : `DUE IN ${rem.daysDelta ?? 0}D`}
                          </span>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              rem.sfg20Tier === 'Statutory'
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                                : 'bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 border border-pink-200 dark:border-pink-900'
                            }`}
                          >
                            {rem.sfg20Tier === 'Statutory' ? 'SFG20 Red · Statutory' : 'SFG20 Pink · Mandatory'}{' '}
                            ({rem.sfg20Code})
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              setGroupMode('sfg20');
                              setSelectedFolderId(rem.folderId);
                              setActiveTab('folders');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[10px] font-semibold text-[#6B7280] dark:text-slate-300 hover:text-[#111827] cursor-pointer"
                          >
                            <Folder className="w-3 h-3" />
                            <span>{folderDef.shortTitle}</span>
                          </button>
                        </div>

                        <div className="text-sm font-bold text-[#111827] dark:text-white">
                          {rem.requiredDocumentTitle}
                        </div>

                        <div className="text-xs text-[#6B7280] dark:text-slate-400">
                          <span className="font-semibold text-[#111827] dark:text-slate-200">
                            {rem.legislation}
                          </span>{' '}
                          — {rem.reasonDetail}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          {rem.asset && onOpenAssetPassport && (
                            <button
                              type="button"
                              onClick={() => onOpenAssetPassport(rem.asset!)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[11px] font-mono font-semibold text-[#111827] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Building2 className="w-3 h-3" />
                              <span>
                                {rem.asset.assetCode} · {rem.asset.assetDescription}
                              </span>
                            </button>
                          )}

                          {rem.contractor && onOpenContractorPassport && (
                            <button
                              type="button"
                              onClick={() => onOpenContractorPassport(rem.contractor!)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[11px] font-medium text-[#111827] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Users className="w-3 h-3" />
                              <span>{rem.contractor.companyName}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rem.contractor && onChaseContractor && (
                          <button
                            type="button"
                            onClick={() => onChaseContractor(rem.contractor!)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 transition-colors cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Chase Contractor</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openUploadForReminder(rem)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white transition-colors cursor-pointer"
                        >
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>
                            {rem.status === 'missing' ? 'Upload Certificate' : 'Upload Renewal'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pre-filled Upload Drawer */}
      <DocumentUploadModal
        isOpen={isUploadOpen}
        onClose={() => {
          setIsUploadOpen(false);
          setUploadPrefill({});
        }}
        onUpload={async (payload) => {
          const uploaded = await onUploadDocument(payload);
          setToastMessage(`Uploaded "${uploaded.title}" to the Compliance Document Vault.`);
          return uploaded;
        }}
        defaultEntityType={uploadPrefill.entityType}
        defaultAsset={uploadPrefill.asset}
        defaultContractor={uploadPrefill.contractor}
        defaultCategory={uploadPrefill.category}
        defaultCertificateType={uploadPrefill.certificateType}
        defaultTitle={uploadPrefill.title}
        defaultBuilding={uploadPrefill.building}
        defaultNotes={uploadPrefill.notes}
        preselectedFile={uploadPrefill.preselectedFile}
        heading={uploadPrefill.heading}
        subheading={uploadPrefill.subheading}
        assets={assets}
        contractors={contractors}
      />
    </div>
  );
};
