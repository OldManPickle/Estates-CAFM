import React, { useMemo, useState } from 'react';
import {
  Building2,
  X,
  PhoneCall,
  User,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Clock,
  Copy,
  Check,
  CheckCircle2,
  Edit3,
  Layers,
  Link2,
  ExternalLink,
  Maximize2,
  Minimize2,
  FileText,
  Plus,
  RefreshCw,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  Download,
} from 'lucide-react';
import {
  ContractorSupplier,
  ContractorContract,
  ContractorQuote,
  ContractorSiteVisitRecord,
  AssetItem,
  AssetPpmRegime,
  CalloutRecord,
  ComplianceDocument,
  PurchaseOrderRecord,
} from '../../types';
import {
  MONTH_SHORT_LABELS,
  computeSingleContractorAttendanceSummary,
} from '../../utils/contractorAttendanceEngine';
import { formatDurationHm } from '../../utils/permitToWorkEngine';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { doesAssetMatchContractor } from '../../utils/storage';
import { isAssetPpmDueOrOverdue, isAssetPpmOverdue } from '../../utils/ppmCompletion';
import {
  DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS,
  formatContractDateUk,
  getContractorContractsList,
  resolvePrimaryContractorContract,
  type EvaluatedContractorContract,
} from '../../utils/contractorContracts';
import {
  getDocumentExpiryStatus,
  getDocumentsForContractor,
} from '../../services/documentVaultService';
import { formatGbp } from '../../services/jobCostingService';
import { EntityDocumentsPanel } from '../documents/EntityDocumentsPanel';
import type { DocumentUploadPayload } from '../documents/DocumentUploadModal';
import { EntityCostingPanel } from '../finance/EntityCostingPanel';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';
import type { QuoteEditorSeed } from '../finance/QuoteEditorDrawer';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import { DrawerBreadcrumbBar } from '../shared/DrawerBreadcrumbBar';
import {
  ConnectedRecordsPanel,
  type EntityLinkActionPayload,
} from '../shared/ConnectedRecordsPanel';
import { CostBreakdownBar, computePoCostBreakdown } from '../shared/CostBreakdownBar';
import { ExceptionDot } from '../shared/StatusHairline';
import { UniversalVisualTimeline } from '../shared/UniversalVisualTimeline';
import type { DrawerStackEntry } from '../../hooks/useDrawerStack';
import type {
  RelationalDataset,
  RelationalEntityType,
} from '../../utils/relationalGraph';
import { ContractorContractModal, type ContractModalMode } from './ContractorContractModal';
import { ContractorCalloutHistoryPanel } from './ContractorCalloutHistoryPanel';

interface ContractorPassportModalProps {
  isOpen: boolean;
  contractor: ContractorSupplier | null;
  tenantId?: string;
  assets?: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  warningThresholdDays?: number;
  documents?: ComplianceDocument[];
  purchaseOrders?: PurchaseOrderRecord[];
  quotes?: ContractorQuote[];
  siteVisits?: ContractorSiteVisitRecord[];
  relationalDataset?: RelationalDataset;
  drawerStack?: DrawerStackEntry[];
  onStackBack?: () => void;
  onStackJumpTo?: (index: number) => void;
  onStackCloseAll?: () => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenConnectionMap?: (type: RelationalEntityType, id: string, label: string) => void;
  canLinkRecords?: boolean;
  onLinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  onUnlinkRecord?: (payload: EntityLinkActionPayload) => void | Promise<void>;
  canDeleteDocuments?: boolean;
  canApprovePurchaseOrders?: boolean;
  onUploadDocument?: (payload: DocumentUploadPayload) => Promise<ComplianceDocument>;
  onDeleteDocument?: (doc: ComplianceDocument) => Promise<void> | void;
  onCreatePurchaseOrder?: (prefill: PurchaseOrderPrefillContext) => void;
  onEditPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onDownloadPurchaseOrderPdf?: (po: PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onCreateQuote?: (seed: QuoteEditorSeed) => void;
  onRequestContractorQuote?: (contractor: ContractorSupplier) => void;
  onConvertQuoteToPo?: (quote: ContractorQuote) => void;
  onOpenCustomerCommercialView?: (scope: {
    title: string;
    quotes: ContractorQuote[];
    purchaseOrders: PurchaseOrderRecord[];
  }) => void;
  onShareComplianceLink?: (contractor: ContractorSupplier) => void;
  onSaveContractorContracts?: (
    contractor: ContractorSupplier,
    nextContracts: ContractorContract[],
    auditAction: 'create' | 'edit' | 'renew' | 'delete',
    contractTitle: string
  ) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenReactiveJob?: (job: ReactiveBreakdownJob) => void;
  onOpenOnSiteLedger?: (contractor: ContractorSupplier) => void;
  onClose: () => void;
  onEdit?: (contractor: ContractorSupplier) => void;
  onViewContractorAssets?: (companyName: string) => void;
  onCompleteAssetPpm?: (asset: AssetItem, contractorName: string) => void;
  onCompleteContractorPpms?: (contractor: ContractorSupplier, linkedAssets: AssetItem[]) => void;
}

const FIELD_LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';
const READONLY_FIELD_CLASS =
  'w-full min-w-0 px-3 py-2 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-lg text-sm text-slate-900 dark:text-slate-100';

function getContractStatusBadgeClasses(status: EvaluatedContractorContract['computedStatus']) {
  switch (status) {
    case 'Expired':
      return {
        pill: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        dot: 'bg-rose-600',
        cardBorder: 'border-rose-200 dark:border-rose-800/80',
      };
    case 'Expiring Soon':
      return {
        pill: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        dot: 'bg-amber-500',
        cardBorder: 'border-amber-200 dark:border-amber-800/80',
      };
    case 'Renewed':
      return {
        pill: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700',
        dot: 'bg-slate-400',
        cardBorder: 'border-slate-200 dark:border-slate-700/80',
      };
    default:
      return {
        pill: 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
        dot: 'bg-emerald-500',
        cardBorder: 'border-slate-200 dark:border-slate-700/80',
      };
  }
}

export const ContractorPassportModal: React.FC<ContractorPassportModalProps> = ({
  isOpen,
  contractor,
  tenantId,
  assets = [],
  ppmRegimes = [],
  callouts = [],
  reactiveJobs = [],
  warningThresholdDays = DEFAULT_CONTRACT_EXPIRY_THRESHOLD_DAYS,
  documents = [],
  purchaseOrders = [],
  quotes = [],
  siteVisits = [],
  relationalDataset,
  drawerStack = [],
  onStackBack,
  onStackJumpTo,
  onStackCloseAll,
  onNavigateEntity,
  onOpenConnectionMap,
  canLinkRecords = false,
  onLinkRecord,
  onUnlinkRecord,
  canDeleteDocuments = false,
  canApprovePurchaseOrders = false,
  onUploadDocument,
  onDeleteDocument,
  onCreatePurchaseOrder,
  onEditPurchaseOrder,
  onDownloadPurchaseOrderPdf,
  onApprovePurchaseOrder,
  onCreateQuote,
  onRequestContractorQuote,
  onConvertQuoteToPo,
  onOpenCustomerCommercialView,
  onShareComplianceLink,
  onSaveContractorContracts,
  onOpenAssetPassport,
  onOpenCalloutDetail,
  onOpenReactiveJob,
  onOpenOnSiteLedger,
  onClose,
  onEdit,
  onViewContractorAssets,
  onCompleteAssetPpm,
  onCompleteContractorPpms,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showAllContracts, setShowAllContracts] = useState(false);
  const [isExportingBundle, setIsExportingBundle] = useState(false);
  const [bundleNotice, setBundleNotice] = useState<string | null>(null);
  const [contractModalState, setContractModalState] = useState<{
    isOpen: boolean;
    mode: ContractModalMode;
    target: ContractorContract | null;
  }>({ isOpen: false, mode: 'create', target: null });

  const evaluatedContracts = useMemo(() => {
    if (!contractor) return [];
    return getContractorContractsList(contractor, { warningThresholdDays });
  }, [contractor, warningThresholdDays]);

  const primaryContract = useMemo(() => {
    if (!contractor) return null;
    return resolvePrimaryContractorContract(contractor, { warningThresholdDays });
  }, [contractor, warningThresholdDays]);

  if (!isOpen || !contractor) return null;

  const handleCopy = (fieldKey: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const assignedAssets = assets.filter((a) =>
    doesAssetMatchContractor(a.assignedTo, contractor.companyName)
  );

  const contractorCallouts = callouts.filter(
    (c) =>
      c.contractorId === contractor.id ||
      (c.contractorName || '').trim().toLowerCase() === contractor.companyName.trim().toLowerCase()
  );

  const contractorPos = purchaseOrders.filter(
    (po) =>
      po.status !== 'draft' &&
      po.status !== 'cancelled' &&
      po.status !== 'rejected' &&
      (po.contractorId === contractor.id ||
        (po.contractorName || '').trim().toLowerCase() ===
          contractor.companyName.trim().toLowerCase())
  );

  const effectivePoGross = (po: PurchaseOrderRecord) =>
    (po.status === 'invoiced' || po.status === 'paid') &&
    typeof po.invoicedGrossAmount === 'number' &&
    po.invoicedGrossAmount > 0
      ? po.invoicedGrossAmount
      : Number(po.grossAmount) || 0;

  const currentYearPrefix = String(new Date().getFullYear());
  const ytdPoSpend = contractorPos
    .filter((po) => (po.invoiceDate || po.issuedAt || po.requestedAt || '').startsWith(currentYearPrefix))
    .reduce((sum, po) => sum + effectivePoGross(po), 0);
  const lifetimePoSpend = contractorPos.reduce((sum, po) => sum + effectivePoGross(po), 0);
  const poCostBreakdown = computePoCostBreakdown(contractorPos);

  const resolvedCallouts = contractorCallouts.filter((c) => c.isResolved || c.status === 'closed');
  const overdueAssetPpms = assignedAssets.filter((a) => isAssetPpmOverdue(a)).length;
  const slaDenominator = resolvedCallouts.length + assignedAssets.length;
  const slaCompliantCount =
    resolvedCallouts.length + Math.max(0, assignedAssets.length - overdueAssetPpms);
  const onTimeSlaPct =
    slaDenominator > 0 ? Math.round((slaCompliantCount / slaDenominator) * 100) : 100;

  const openCalloutsCount = contractorCallouts.filter(
    (c) => !c.isResolved && c.status !== 'closed'
  ).length;
  const duePpmsCount = assignedAssets.filter((a) => isAssetPpmDueOrOverdue(a)).length;
  const activeJobsCount = openCalloutsCount + duePpmsCount;

  const contractorDocs = getDocumentsForContractor(
    documents,
    contractor.id,
    contractor.companyName
  );

  const handleExportAuditBundle = async () => {
    setIsExportingBundle(true);
    setBundleNotice(null);
    try {
      const { exportContractorAuditBundlePdf } = await import(
        '../../utils/contractorAuditBundlePdf'
      );
      const res = exportContractorAuditBundlePdf({
        companyName: tenantId || 'Estates CAFM',
        exportedBy: 'Estates Admin',
        contractor,
        assets: assignedAssets,
        callouts: contractorCallouts,
        purchaseOrders: contractorPos,
        documents: contractorDocs,
      });
      setBundleNotice(`Exported ${res.fileName} (${res.fingerprintShort})`);
      window.setTimeout(() => setBundleNotice(null), 5000);
    } finally {
      setIsExportingBundle(false);
    }
  };

  const isSuspended = contractor.status === 'Suspended';

  let insuranceStatus: 'valid' | 'expiring_soon' | 'expired' | 'unknown' = 'unknown';
  if (contractor.insuranceExpiry) {
    const today = new Date();
    const expDate = new Date(contractor.insuranceExpiry);
    const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      insuranceStatus = 'expired';
    } else if (diffDays <= 60) {
      insuranceStatus = 'expiring_soon';
    } else {
      insuranceStatus = 'valid';
    }
  }

  const statusTextClass =
    contractor.status === 'Active'
      ? 'text-emerald-400'
      : contractor.status === 'Suspended'
      ? 'text-amber-300'
      : 'text-slate-300';

  return (
    <SlideOverDrawer
      id="contractor-passport-modal-backdrop"
      panelId="contractor-passport-dialog"
      size="3xl"
      isMaximized={isMaximized}
      ariaLabelledBy="contractor-passport-title"
      onClose={onClose}
    >
      {/* Breadcrumb Stack Bar */}
      {drawerStack.length > 1 && onStackBack && onStackJumpTo && onStackCloseAll && (
        <DrawerBreadcrumbBar
          stack={drawerStack}
          onBack={onStackBack}
          onJumpTo={onStackJumpTo}
          onCloseAll={onStackCloseAll}
        />
      )}
      {/* Unified Dark Drawer Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-blue-300 inline-flex items-center gap-1">
                  <span>{contractor.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('accountNumber', contractor.accountNumber)}
                    className="text-slate-400 hover:text-blue-200 transition-colors cursor-pointer"
                    title="Copy account reference"
                    aria-label="Copy account reference"
                  >
                    {copiedField === 'accountNumber' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-sans font-medium text-slate-300">
                  {contractor.tradeCategory}
                </span>
                <span className="text-slate-600">·</span>
                <span className={`font-semibold ${statusTextClass}`}>{contractor.status}</span>
                <span className="text-slate-600">·</span>
                <span className="font-sans">Contractor Passport</span>
              </div>

              <h2
                id="contractor-passport-title"
                className="text-base font-bold tracking-tight text-white leading-snug break-words"
              >
                {contractor.companyName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="contractor-export-audit-bundle-btn"
              type="button"
              disabled={isExportingBundle}
              onClick={() => void handleExportAuditBundle()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              title="Export tamper-evident SHA-256 Contractor Audit Bundle PDF"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden md:inline">
                {isExportingBundle ? 'Exporting...' : 'Audit Bundle'}
              </span>
            </button>
            {onEdit && (
              <button
                id="passport-edit-contractor-btn"
                type="button"
                onClick={() => onEdit(contractor)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                title="Edit contractor profile"
              >
                <Edit3 className="w-3.5 h-3.5 text-blue-300" />
                <span className="hidden sm:inline">Edit Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              id="close-contractor-passport-btn"
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
        {bundleNotice && (
          <div className="px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-slate-100 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-mono text-[11px]">{bundleNotice}</span>
          </div>
        )}

        {/* 3-KPI Executive Strip: YTD PO Spend, On-Time SLA, Active Jobs */}
        <section
          id="contractor-profile-kpi-strip"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 space-y-1">
            <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400 block">
              YTD PO Spend
            </span>
            <div className="text-xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
              {formatGbp(ytdPoSpend)}
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
              Lifetime <span className="font-mono font-semibold text-[#111827] dark:text-slate-200">{formatGbp(lifetimePoSpend)}</span> · {contractorPos.length} PO{contractorPos.length === 1 ? '' : 's'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                On-Time SLA
              </span>
              <ExceptionDot
                status={onTimeSlaPct >= 90 ? 'ok' : onTimeSlaPct >= 75 ? 'warning' : 'critical'}
                size="sm"
              />
            </div>
            <div
              className={`text-xl font-bold font-mono tabular-nums ${
                onTimeSlaPct < 75
                  ? 'text-rose-700 dark:text-rose-400'
                  : onTimeSlaPct < 90
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-[#111827] dark:text-white'
              }`}
            >
              {onTimeSlaPct}%
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
              {resolvedCallouts.length} resolved · {overdueAssetPpms} overdue PPM{overdueAssetPpms === 1 ? '' : 's'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                Active Jobs
              </span>
              <ExceptionDot
                status={openCalloutsCount > 0 ? 'warning' : 'neutral'}
                size="sm"
              />
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
              {activeJobsCount}
            </div>
            <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
              {openCalloutsCount} open call-out{openCalloutsCount === 1 ? '' : 's'} · {duePpmsCount} due PPM{duePpmsCount === 1 ? '' : 's'}
            </div>
          </div>
        </section>

        {/* Suspended Warning Notice */}
        {isSuspended && (
          <div className="px-3.5 py-3 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200 rounded-xl text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-amber-900 dark:text-amber-100">
                Compliance Hold — Suspended Vendor
              </div>
              <p className="mt-0.5 text-amber-900/90 dark:text-amber-300 leading-relaxed">
                This contractor is currently suspended from estate work orders pending compliance
                review. Do not issue work permits or keys without Estates Director sign-off.
              </p>
            </div>
          </div>
        )}

        {/* 24/7 Emergency Escalation Line (Top priority for on-site engineers) */}
        <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 bg-rose-600 text-white rounded-lg shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                24/7 Out-of-Hours Emergency Escalation Line
              </div>
              <a
                href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
                className="font-mono tabular-nums text-base font-semibold text-rose-950 dark:text-rose-100 hover:underline block"
              >
                {contractor.emergencyPhone}
              </a>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('emergencyPhone', contractor.emergencyPhone)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-800 dark:text-rose-200 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              title="Copy phone number"
            >
              {copiedField === 'emergencyPhone' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedField === 'emergencyPhone' ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              id="passport-emergency-call-btn"
              href={`tel:${contractor.emergencyPhone.replace(/\s+/g, '')}`}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Hotline</span>
            </a>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Trade Specialism
            </span>
            <span className="text-sm font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
              {contractor.tradeCategory}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Account Reference
            </span>
            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white block mt-0.5 truncate">
              {contractor.accountNumber}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              SLA Response
            </span>
            <span className="text-sm font-semibold text-blue-700 dark:text-blue-400 block mt-0.5 truncate">
              {contractor.slaLevel || 'Standard Terms'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Assigned Assets
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white block mt-0.5">
              {assignedAssets.length} asset{assignedAssets.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Contact Details & Office Communication */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Primary Contact &amp; Office Details</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Direct account contact, office switchboard, dispatch email, and depot address.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Lead Contact Name</span>
              <div className={`${READONLY_FIELD_CLASS} font-medium`}>
                {contractor.primaryContactName}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Standard Office Line</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-center justify-between gap-2`}>
                <a
                  href={`tel:${contractor.officePhone.replace(/\s+/g, '')}`}
                  className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 hover:underline truncate"
                >
                  {contractor.officePhone}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('officePhone', contractor.officePhone)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  title="Copy office phone"
                  aria-label="Copy office phone"
                >
                  {copiedField === 'officePhone' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Dispatch / Billing Email</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-center justify-between gap-2`}>
                <a
                  href={`mailto:${contractor.email}`}
                  className="text-blue-700 dark:text-blue-400 hover:underline truncate"
                >
                  {contractor.email}
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('email', contractor.email)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  title="Copy email"
                  aria-label="Copy email"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className={FIELD_LABEL_CLASS}>Registered Address</span>
              <div className={`${READONLY_FIELD_CLASS} flex items-start gap-2`}>
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span className="truncate">
                  {contractor.address || 'London & Home Counties Depot'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Contract Summary Card */}
        <section
          id="contractor-contract-summary-card"
          aria-labelledby="contractor-contract-summary-heading"
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="contractor-contract-summary-heading"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                <span>Service Contract &amp; Term</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active agreement term, renewal window, notice period, and historical contract
                records.
              </p>
            </div>
            {onSaveContractorContracts && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {primaryContract && (
                  <>
                    <button
                      id="passport-edit-contract-btn"
                      type="button"
                      onClick={() =>
                        setContractModalState({
                          isOpen: true,
                          mode: 'edit',
                          target: primaryContract.contract,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      id="passport-renew-contract-btn"
                      type="button"
                      onClick={() =>
                        setContractModalState({
                          isOpen: true,
                          mode: 'renew',
                          target: primaryContract.contract,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Renew</span>
                    </button>
                  </>
                )}
                <button
                  id="passport-add-contract-btn"
                  type="button"
                  onClick={() =>
                    setContractModalState({
                      isOpen: true,
                      mode: 'create',
                      target: null,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Contract</span>
                </button>
              </div>
            )}
          </div>

          {primaryContract ? (() => {
            const style = getContractStatusBadgeClasses(primaryContract.computedStatus);
            const otherContracts = evaluatedContracts.filter(
              (c) => c.contract.contractId !== primaryContract.contract.contractId
            );

            return (
              <div
                className={`rounded-xl bg-white dark:bg-slate-900 border ${style.cardBorder} overflow-hidden`}
              >
                <div className="p-4 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {primaryContract.contract.title}
                        </span>
                        {primaryContract.contract.contractRef && (
                          <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {primaryContract.contract.contractRef}
                          </span>
                        )}
                      </div>
                      {primaryContract.contract.scopeSummary && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {primaryContract.contract.scopeSummary}
                        </p>
                      )}
                    </div>

                    <span
                      id="passport-contract-status-badge"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${style.pill}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                      <span>{primaryContract.computedStatus}</span>
                    </span>
                  </div>

                  {/* Start / End / Countdown Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Contract Start Date
                      </span>
                      <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {primaryContract.contract.startDate
                          ? formatContractDateUk(primaryContract.contract.startDate)
                          : 'Not recorded'}
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Contract End Date
                      </span>
                      <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {primaryContract.hasEndDate
                          ? formatContractDateUk(primaryContract.contract.endDate)
                          : 'No end date set'}
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        {primaryContract.daysRemaining !== null &&
                        primaryContract.daysRemaining < 0
                          ? 'Days Overdue'
                          : 'Days Remaining'}
                      </span>
                      <div
                        id="passport-contract-countdown"
                        className={`font-mono tabular-nums text-sm font-semibold mt-0.5 ${
                          primaryContract.computedStatus === 'Expired'
                            ? 'text-rose-700 dark:text-rose-400'
                            : primaryContract.computedStatus === 'Expiring Soon'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {!primaryContract.hasEndDate || primaryContract.daysRemaining === null
                          ? 'Rolling agreement'
                          : primaryContract.daysRemaining < 0
                          ? `${primaryContract.daysOverdue} day${primaryContract.daysOverdue === 1 ? '' : 's'} overdue`
                          : primaryContract.daysRemaining === 0
                          ? 'Expires today'
                          : `${primaryContract.daysRemaining} day${primaryContract.daysRemaining === 1 ? '' : 's'} left`}
                      </div>
                    </div>
                  </div>

                  {(primaryContract.contract.noticePeriodDays !== undefined ||
                    primaryContract.contract.documentRef) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      {primaryContract.contract.noticePeriodDays !== undefined && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>
                            Notice period:{' '}
                            <strong className="font-mono text-slate-700 dark:text-slate-200">
                              {primaryContract.contract.noticePeriodDays} days
                            </strong>
                          </span>
                        </span>
                      )}
                      {primaryContract.contract.documentRef && (
                        <span className="inline-flex items-center gap-1">
                          <FileCheck2 className="w-3 h-3 text-slate-400" />
                          <span className="truncate max-w-xs">
                            Ref:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {primaryContract.contract.documentRef}
                            </strong>
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Additional / Historical Contracts Accordion */}
                {otherContracts.length > 0 && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
                    <button
                      type="button"
                      id="passport-toggle-contract-history-btn"
                      onClick={() => setShowAllContracts((v) => !v)}
                      className="w-full px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span>
                        Additional &amp; Historical Contracts ({otherContracts.length})
                      </span>
                      {showAllContracts ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {showAllContracts && (
                      <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                        {otherContracts.map((item) => {
                          const itemStyle = getContractStatusBadgeClasses(item.computedStatus);
                          return (
                            <div
                              key={item.contract.contractId}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {item.contract.title}
                                  </span>
                                  {item.contract.contractRef && (
                                    <span className="font-mono text-[10px] text-slate-500">
                                      {item.contract.contractRef}
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {formatContractDateUk(item.contract.startDate)} →{' '}
                                  {item.hasEndDate
                                    ? formatContractDateUk(item.contract.endDate)
                                    : 'No end date set'}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${itemStyle.pill}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${itemStyle.dot}`} />
                                  {item.computedStatus}
                                </span>
                                {onSaveContractorContracts && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setContractModalState({
                                        isOpen: true,
                                        mode: 'edit',
                                        target: item.contract,
                                      })
                                    }
                                    className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded cursor-pointer"
                                    title="Edit contract"
                                    aria-label={`Edit ${item.contract.title}`}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })() : (
            <div className="p-5 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  No service contract recorded yet
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  Track start and end dates, notice periods, and automatic expiry alerts for{' '}
                  {contractor.companyName}.
                </p>
              </div>
              {onSaveContractorContracts && (
                <button
                  type="button"
                  onClick={() =>
                    setContractModalState({
                      isOpen: true,
                      mode: 'create',
                      target: null,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Contract</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Compliance, Insurance & Service Agreement */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Compliance, Insurance &amp; SLA</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div
              className={`p-3.5 rounded-xl border ${
                insuranceStatus === 'expired'
                  ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80'
                  : insuranceStatus === 'expiring_soon'
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80'
                  : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
              }`}
            >
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Public Liability Expiry
              </span>
              <div className="flex items-center gap-1.5 mt-1 font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{contractor.insuranceExpiry || 'On file'}</span>
              </div>
              {insuranceStatus === 'expired' && (
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400 block mt-1">
                  Expired — renewal required
                </span>
              )}
              {insuranceStatus === 'expiring_soon' && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 block mt-1">
                  Expiring within 60 days
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                SLA Commitment
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white block mt-1">
                {contractor.slaLevel || 'Standard Response Terms'}
              </span>
            </div>
          </div>

          {contractor.notes && (
            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">
                Operational Notes &amp; Access Guidance
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {contractor.notes}
              </p>
            </div>
          )}

          {/* History & Schedule Visual Timeline (Grouped by Site / Asset with PO Chips, Cert Dots & Expiry Gates) */}
          {relationalDataset && (
            <div className="pt-2">
              <UniversalVisualTimeline
                scopeType="contractor"
                scopeId={contractor.id}
                dataset={relationalDataset}
                tenantId={tenantId}
                defaultZoom="quarter"
                onNavigateEntity={onNavigateEntity}
              />
            </div>
          )}

          {/* Side-by-Side: Compliance Certificates & Accreditations (with Expiry Gates) + PO Spend Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            {/* Left: Compliance Accreditations & Expiry Gate Matrix */}
            <div
              id="contractor-compliance-gates-card"
              className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#6B7280]" />
                    <span>Compliance Certificates &amp; Accreditations</span>
                  </h4>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    Gas Safe, F-Gas, Insurance &amp; RAMS expiry gates
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#6B7280]">
                  {contractorDocs.length} on file
                </span>
              </div>

              <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden text-xs">
                {/* Public Liability Insurance Gate */}
                <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#F8F9FA]/60 dark:bg-slate-950/40">
                  <div className="flex items-center gap-2 min-w-0">
                    <ExceptionDot
                      status={
                        insuranceStatus === 'expired'
                          ? 'critical'
                          : insuranceStatus === 'expiring_soon'
                          ? 'warning'
                          : insuranceStatus === 'valid'
                          ? 'ok'
                          : 'neutral'
                      }
                      size="sm"
                    />
                    <span className="font-medium text-[#111827] dark:text-slate-100 truncate">
                      Public &amp; Employers Liability Insurance
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#6B7280] shrink-0">
                    {contractor.insuranceExpiry || 'Not recorded'}
                  </span>
                </div>

                {/* Uploaded Accreditations / Certificates */}
                {contractorDocs.slice(0, 5).map((doc) => {
                  const expStatus = getDocumentExpiryStatus(doc.expiryDate);
                  const dotSev =
                    expStatus === 'expired'
                      ? 'critical'
                      : expStatus === 'expiring_30d' || expStatus === 'expiring_60d'
                      ? 'warning'
                      : expStatus === 'valid'
                      ? 'ok'
                      : 'neutral';
                  return (
                    <div
                      key={doc.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-slate-900"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ExceptionDot status={dotSev} size="sm" />
                        <span className="text-[#111827] dark:text-slate-200 truncate">
                          {doc.title || doc.fileName}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-[11px] shrink-0 ${
                          dotSev === 'critical'
                            ? 'text-rose-700 dark:text-rose-400 font-semibold'
                            : dotSev === 'warning'
                            ? 'text-amber-700 dark:text-amber-400 font-semibold'
                            : 'text-[#6B7280]'
                        }`}
                      >
                        {doc.expiryDate || 'No expiry'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: PO Spend Breakdown with Standardized CostBreakdownBar & Clickable PO Rows */}
            <div
              id="contractor-po-spend-breakdown-card"
              className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <CostBreakdownBar
                heading="PO Spend Breakdown"
                compact
                ppmAmount={poCostBreakdown.ppmMaintenance.amountGbp}
                ppmPct={poCostBreakdown.ppmMaintenance.pct}
                reactiveAmount={poCostBreakdown.reactiveRepairs.amountGbp}
                reactivePct={poCostBreakdown.reactiveRepairs.pct}
                sparesAmount={poCostBreakdown.sparesAndParts.amountGbp}
                sparesPct={poCostBreakdown.sparesAndParts.pct}
                totalAmount={poCostBreakdown.totalAllocatedGbp}
              />

              {contractorPos.length > 0 ? (
                <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden">
                  {contractorPos.slice(0, 4).map((po) => (
                    <button
                      key={po.id}
                      type="button"
                      onClick={() => onEditPurchaseOrder?.(po)}
                      className="w-full px-3 py-2 text-left bg-white dark:bg-slate-900 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/60 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span className="font-mono font-semibold text-[#111827] dark:text-white whitespace-nowrap shrink-0">
                          {po.poNumber}
                        </span>
                        <span className="text-[#6B7280] dark:text-slate-400 truncate">
                          {po.title}
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-[#111827] dark:text-white whitespace-nowrap shrink-0">
                        {formatGbp(po.grossAmount)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                  No purchase orders raised against this contractor yet.
                </p>
              )}
            </div>
          </div>

          {/* Contractor Insurance PDFs, Accreditations & RAMS Vault */}
          <div className="pt-2">
            <EntityDocumentsPanel
              documents={getDocumentsForContractor(documents, contractor.id, contractor.companyName)}
              entityType="contractor"
              entityId={contractor.id}
              contractor={contractor}
              defaultCategory="insurance"
              heading="Insurance Certificates, RAMS & Accreditations"
              emptyLabel="No Public/Employers Liability PDFs, SafeContractor/CHAS accreditations, or RAMS uploaded for this contractor yet."
              canUpload={Boolean(onUploadDocument)}
              canDelete={canDeleteDocuments}
              compact
              onUploadDocument={onUploadDocument}
              onDeleteDocument={onDeleteDocument}
            />
          </div>

          {/* Supplier Purchase Orders, Quotes & Spend History */}
          {onCreatePurchaseOrder && (
            <div className="pt-2">
              <EntityCostingPanel
                title="Supplier Quotes, Purchase Orders & Spend"
                subtitle="Quotes, POs, 3-way invoice variance & Customer Commercial View"
                purchaseOrders={purchaseOrders}
                quotes={quotes}
                documents={documents}
                contractorId={contractor.id}
                contractorName={contractor.companyName}
                prefill={{
                  sourceType: 'general',
                  contractorId: contractor.id,
                  contractorName: contractor.companyName,
                }}
                canEdit={Boolean(onCreatePurchaseOrder)}
                canApprove={canApprovePurchaseOrders}
                onCreatePo={(pf) => onCreatePurchaseOrder(pf)}
                onEditPo={(po) => onEditPurchaseOrder?.(po)}
                onDownloadPoPdf={onDownloadPurchaseOrderPdf}
                onApprovePo={onApprovePurchaseOrder}
                onCreateQuote={onCreateQuote}
                onRequestContractorQuote={
                  onRequestContractorQuote ? () => onRequestContractorQuote(contractor) : undefined
                }
                onConvertQuoteToPo={onConvertQuoteToPo}
                onOpenCustomerCommercialView={onOpenCustomerCommercialView}
              />
            </div>
          )}
        </div>

        {/* Standardised Connected Records Panel */}
        {relationalDataset && (
          <ConnectedRecordsPanel
            entityType="contractor"
            entityId={contractor.id}
            dataset={relationalDataset}
            tenantId={tenantId}
            canLinkRecords={canLinkRecords}
            onNavigate={onNavigateEntity}
            onOpenConnectionMap={onOpenConnectionMap}
            onLinkRecord={onLinkRecord}
            onUnlinkRecord={onUnlinkRecord}
          />
        )}

        {/* On-Site Sign-In Attendance & 12-Month Visual Guide (Tied to Commercial Spend) */}
        {(() => {
          const currentYear = new Date().getUTCFullYear();
          const summary = computeSingleContractorAttendanceSummary({
            contractor,
            visits: siteVisits,
            year: currentYear,
          });
          const poById = new Map(purchaseOrders.map((po) => [po.id, po]));

          return (
            <section
              id="contractor-passport-onsite-attendance"
              className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#111827] dark:text-white flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#6B7280]" />
                      <span>On-Site Sign-In Attendance ({currentYear})</span>
                    </h3>
                    {summary.onSiteNowCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>{summary.onSiteNowCount} On Site Now</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                    {summary.yearVisitCount} {summary.yearVisitCount === 1 ? 'visit' : 'visits'} ·{' '}
                    {formatDurationHm(summary.yearTotalMinutes)} verified on-site time
                    {summary.buildingsVisited.length > 0
                      ? ` · Sites: ${summary.buildingsVisited.join(', ')}`
                      : ''}
                  </p>
                </div>

                {onOpenOnSiteLedger && (
                  <button
                    type="button"
                    id="contractor-passport-open-onsite-log-btn"
                    onClick={() => onOpenOnSiteLedger(contractor)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 text-white cursor-pointer"
                  >
                    <span>Open Monthly / Yearly Log</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* 12-Month Visual Presence Bar */}
              <div className="grid grid-cols-12 gap-1">
                {summary.monthlyCounts.map((count, mIdx) => (
                  <div
                    key={mIdx}
                    title={`${MONTH_SHORT_LABELS[mIdx]} ${currentYear}: ${count} ${count === 1 ? 'visit' : 'visits'}`}
                    className={`rounded-md py-1.5 text-center border ${
                      count >= 2
                        ? 'bg-[#111827] text-white border-[#111827] dark:bg-teal-600 dark:border-teal-600'
                        : count === 1
                        ? 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800'
                        : 'bg-[#F8F9FA] text-[#6B7280] border-[#E5E7EB] dark:bg-slate-950 dark:text-slate-500 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-[9px] font-semibold uppercase">{MONTH_SHORT_LABELS[mIdx]}</div>
                    <div className="text-[11px] font-mono font-bold tabular-nums">
                      {count > 0 ? count : '·'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Recent Sign-In Rows */}
              {summary.recentVisits.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-[#E5E7EB] dark:border-slate-800 rounded-lg overflow-hidden">
                  {summary.recentVisits.slice(0, 4).map((v) => {
                    const linkedPo = v.purchaseOrderId ? poById.get(v.purchaseOrderId) : undefined;
                    return (
                      <div
                        key={v.id}
                        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs bg-white dark:bg-slate-950/40"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#111827] dark:text-white truncate">
                            {v.engineerName}{' '}
                            <span className="font-mono text-[10px] text-[#6B7280]">({v.badgeCode})</span>
                            {' · '}
                            <span className="font-normal text-[#6B7280] dark:text-slate-400">
                              {v.building}
                              {v.location ? ` — ${v.location}` : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                            {v.signedInAt.slice(0, 10)} · {v.signedInAt.slice(11, 16)}
                            {v.signedOutAt ? `–${v.signedOutAt.slice(11, 16)}` : '–Live'}
                            {v.durationMinutes ? ` (${formatDurationHm(v.durationMinutes)})` : ''} · {v.purpose}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {linkedPo && onEditPurchaseOrder ? (
                            <button
                              type="button"
                              onClick={() => onEditPurchaseOrder(linkedPo)}
                              className="px-2 py-0.5 rounded bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 font-mono text-[10px] font-bold text-[#111827] dark:text-slate-200 hover:border-teal-500 cursor-pointer"
                            >
                              {linkedPo.poNumber} · {formatGbp(linkedPo.grossAmount ?? linkedPo.netAmount ?? 0)}
                            </button>
                          ) : v.gateStatus === 'blocked' ? (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                              Blocked
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold">
                              No PO
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-[#6B7280] dark:text-slate-400 py-1">
                  No reception sign-ins logged yet for {contractor.companyName} in {currentYear}.
                </div>
              )}
            </section>
          );
        })()}

        {/* Unified Call-Out History across Breakdowns, PPMs & Assets */}
        <ContractorCalloutHistoryPanel
          contractor={contractor}
          tenantId={tenantId}
          assets={assets}
          ppmRegimes={ppmRegimes}
          callouts={callouts}
          reactiveJobs={reactiveJobs}
          onOpenAssetPassport={onOpenAssetPassport}
          onOpenCalloutDetail={onOpenCalloutDetail}
          onOpenReactiveJob={onOpenReactiveJob}
        />

        {/* Assigned CAFM Assets List */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Assigned Equipment Assets</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ({assignedAssets.length})
              </span>
            </h3>
            <div className="flex items-center gap-2 flex-wrap">
              {onCompleteContractorPpms && assignedAssets.length > 0 && (
                <button
                  id="contractor-passport-complete-all-btn"
                  type="button"
                  onClick={() => onCompleteContractorPpms(contractor, assignedAssets)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  title={`Mark multiple PPMs done for ${contractor.companyName}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Complete PPMs</span>
                </button>
              )}
              {onViewContractorAssets && assignedAssets.length > 0 && (
                <button
                  id="view-all-assigned-assets-btn"
                  type="button"
                  onClick={() => {
                    onViewContractorAssets(contractor.companyName);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Filter in Register</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {assignedAssets.length === 0 ? (
            <div className="p-6 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-500 dark:text-slate-400">
              No CAFM assets are currently linked to {contractor.companyName}.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {assignedAssets.map((asset) => {
                const overdue = isAssetPpmOverdue(asset);
                const dueSoon = !overdue && isAssetPpmDueOrOverdue(asset, 30);

                return (
                  <div
                    key={asset.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                          {asset.assetCode}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {asset.assetDescription}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {asset.building} · {asset.location || 'Location not specified'} ·{' '}
                        {asset.ppmFrequency}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono tabular-nums text-[11px] font-semibold inline-flex items-center gap-1 ${
                          overdue
                            ? 'text-rose-700 dark:text-rose-400'
                            : dueSoon
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {overdue && <AlertTriangle className="w-3 h-3 shrink-0" />}
                        <span>
                          {overdue
                            ? `Overdue · ${asset.nextDueDate}`
                            : asset.nextDueDate || 'Unscheduled'}
                        </span>
                      </span>
                      {onCompleteAssetPpm && (
                        <button
                          type="button"
                          onClick={() => onCompleteAssetPpm(asset, contractor.companyName)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-md text-xs font-medium transition-colors cursor-pointer"
                          title={`Mark PPM done for ${asset.assetCode}`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Done</span>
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

      {/* Sticky Bottom Action Footer — matching CAFM Editor */}
      <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>
              ID <span className="font-mono text-slate-700 dark:text-slate-300">{contractor.id}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onShareComplianceLink && (
              <button
                type="button"
                onClick={() => onShareComplianceLink(contractor)}
                className="px-3 py-2 text-xs font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Send zero-login magic link so contractor can upload renewed Insurance, RAMS, or SafeContractor PDFs"
              >
                <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Send Compliance Link</span>
              </button>
            )}
            <button
              id="close-passport-footer-btn"
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(contractor)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Contract Add / Edit / Renew Slide-Over Drawer */}
      {onSaveContractorContracts && (
        <ContractorContractModal
          isOpen={contractModalState.isOpen}
          mode={contractModalState.mode}
          contractorName={contractor.companyName}
          tradeCategory={contractor.tradeCategory}
          existingContracts={evaluatedContracts.map((e) => e.contract)}
          targetContract={contractModalState.target}
          warningThresholdDays={warningThresholdDays}
          onClose={() => setContractModalState((prev) => ({ ...prev, isOpen: false }))}
          onSave={(nextContracts, auditAction, contractTitle) =>
            onSaveContractorContracts(contractor, nextContracts, auditAction, contractTitle)
          }
          onDelete={(nextContracts, deletedTitle) =>
            onSaveContractorContracts(contractor, nextContracts, 'delete', deletedTitle)
          }
        />
      )}
    </SlideOverDrawer>
  );
};
