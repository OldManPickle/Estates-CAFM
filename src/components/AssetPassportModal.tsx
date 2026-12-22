import React, { useState, useEffect, useMemo } from 'react';
import { AssetItem, SFG20Tier, BSRIARisk, ContractorSupplier, CalloutRecord, MaintenanceLogEntry } from '../types';
import { toNaturalLanguageSystem } from '../utils/assetSystems';
import {
  getSFG20Meaning,
  getSFG20Code,
  inferSFG20Frequency,
  getSFG20FrequencyExplanation,
} from '../utils/sfg20Codes';
import { generateQrDataUrl, getAssetScanUrl } from '../utils/qrCodeGenerator';
import { findMatchingContractor } from '../utils/storage';
import { getCalloutsForAsset } from '../utils/calloutAssetLink';
import { isInHouseCallout } from '../utils/calloutStorage';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import {
  X,
  QrCode,
  Calendar,
  Clock,
  ShieldAlert,
  User,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  FileCheck2,
  Copy,
  Check,
  Printer,
  Edit3,
  ExternalLink,
  ShieldCheck,
  Info,
  CalendarCheck2,
  Building2,
  PhoneCall,
  Phone,
  Mail,
  History,
  Eye,
  Maximize2,
  Minimize2,
  Tag,
  ClipboardList,
  Package,
} from 'lucide-react';

type PassportTab = 'overview' | 'ppm' | 'compliance' | 'ownership' | 'logs';
type HistoryFilter = 'all' | 'callouts' | 'ppm';

type UnifiedAuditEntry =
  | { kind: 'callout'; sortTime: number; callout: CalloutRecord }
  | { kind: 'ppm'; sortTime: number; log: MaintenanceLogEntry; index: number };

interface AssetPassportModalProps {
  asset: AssetItem | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenEdit?: (asset: AssetItem) => void;
  onOpenFullEditor?: (asset: AssetItem) => void;
  onOpenMaintenanceLog?: (asset: AssetItem, callout?: CalloutRecord) => void;
  onOpenStickerPrint?: (asset: AssetItem) => void;
  contractors?: ContractorSupplier[];
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  callouts?: CalloutRecord[];
  onOpenCalloutModal?: (callout: CalloutRecord) => void;
  onLogNewCallout?: (asset: AssetItem) => void;
  onCompletePpm?: (asset: AssetItem) => void;
}

const FIELD_LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';
const READONLY_FIELD_CLASS =
  'w-full min-w-0 px-3 py-2 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-lg text-sm text-slate-900 dark:text-slate-100';

function getTierTextClass(tier: SFG20Tier): string {
  switch (tier) {
    case 'Statutory':
      return 'text-rose-700 dark:text-rose-400';
    case 'Mandatory':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-blue-700 dark:text-blue-400';
  }
}

function getRiskTextClass(risk: BSRIARisk): string {
  switch (risk) {
    case 'Critical':
      return 'text-rose-700 dark:text-rose-400';
    case 'High':
      return 'text-orange-700 dark:text-orange-400';
    case 'Medium':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-emerald-700 dark:text-emerald-400';
  }
}

function getDefaultRiskScore(risk: BSRIARisk): number {
  switch (risk) {
    case 'Critical':
      return 5;
    case 'High':
      return 4;
    case 'Medium':
      return 3;
    default:
      return 1;
  }
}

export const AssetPassportModal: React.FC<AssetPassportModalProps> = ({
  asset,
  isOpen,
  onClose,
  onOpenEdit,
  onOpenFullEditor,
  onOpenMaintenanceLog,
  onOpenStickerPrint,
  contractors = [],
  onOpenContractorPassport,
  callouts = [],
  onOpenCalloutModal,
  onLogNewCallout,
  onCompletePpm,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<PassportTab>('overview');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  useEffect(() => {
    if (asset) {
      setActiveTab('overview');
      setHistoryFilter('all');
      const scanUrl = getAssetScanUrl(asset.id);
      generateQrDataUrl(scanUrl, 260).then(setQrDataUrl);
    }
  }, [asset]);

  const linkedCallouts = useMemo(
    () => (asset ? getCalloutsForAsset(asset, callouts) : []),
    [asset, callouts]
  );

  const maintenanceLogs = asset?.maintenanceLogs || [];
  const totalAuditCount = linkedCallouts.length + maintenanceLogs.length;

  const openCalloutsCount = useMemo(
    () => linkedCallouts.filter((c) => c.status === 'active' || c.status === 'ongoing').length,
    [linkedCallouts]
  );

  const unifiedAuditTimeline = useMemo<UnifiedAuditEntry[]>(() => {
    const entries: UnifiedAuditEntry[] = [];

    if (historyFilter === 'all' || historyFilter === 'callouts') {
      linkedCallouts.forEach((callout) => {
        const ts = new Date(callout.calloutDateTime).getTime();
        entries.push({
          kind: 'callout',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          callout,
        });
      });
    }

    if (historyFilter === 'all' || historyFilter === 'ppm') {
      maintenanceLogs.forEach((log, index) => {
        const ts = new Date(log.completedDate || log.recordedAt || 0).getTime();
        entries.push({
          kind: 'ppm',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          log,
          index,
        });
      });
    }

    return entries.sort((a, b) => b.sortTime - a.sortTime);
  }, [linkedCallouts, maintenanceLogs, historyFilter]);

  if (!isOpen || !asset) return null;

  const todayStr = new Date().toISOString().split('T')[0];
  const isOverdue = Boolean(asset.nextDueDate && asset.nextDueDate < todayStr);
  const in30DaysStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isDueSoon = Boolean(
    asset.nextDueDate && asset.nextDueDate >= todayStr && asset.nextDueDate <= in30DaysStr
  );

  const sfgCode = asset.sfg20Code || getSFG20Code(asset.assetSystem);
  const sfgMeaning = getSFG20Meaning(asset.sfg20Code || asset.assetSystem);
  const sfgRecFreq = inferSFG20Frequency(
    asset.assetDescription,
    asset.assetSystem,
    asset.assetGroup,
    asset.sfg20Code,
    asset.sfg20Tier
  );
  const sfgFreqExplanation = getSFG20FrequencyExplanation(sfgRecFreq, asset.sfg20Code);
  const scanUrl = getAssetScanUrl(asset.id);
  const matchedContractor = findMatchingContractor(asset.assignedTo, contractors);
  const riskScore = asset.bsriaScore || getDefaultRiskScore(asset.bsriaRisk);

  const activeCallout = linkedCallouts.find((c) => c.status === 'active');
  const ongoingCallout = linkedCallouts.find((c) => c.status === 'ongoing');

  const handleCopyLink = () => {
    navigator.clipboard.writeText(scanUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(asset.assetCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleExportPdf = async () => {
    const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
    generateSingleAssetPdf(asset);
  };

  const handleOpenEditor = () => {
    onClose();
    if (onOpenFullEditor) {
      onOpenFullEditor(asset);
    } else if (onOpenEdit) {
      onOpenEdit(asset);
    }
  };

  const tabs: {
    id: PassportTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    alertDot?: boolean;
  }[] = [
    { id: 'overview', label: 'Details & QR', icon: <Tag className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'ppm', label: 'PPM Schedule', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'compliance', label: 'Compliance', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
    {
      id: 'ownership',
      label: 'Ownership & Permits',
      icon: <User className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'logs',
      label: 'History & Logs',
      icon: <History className="w-3.5 h-3.5 shrink-0" />,
      badge: totalAuditCount > 0 ? totalAuditCount : undefined,
      alertDot: openCalloutsCount > 0,
    },
  ];

  // Shared section renderers (used in focused tabs and seamlessly included in print view)
  const renderAlertBanners = () => {
    if (!isOverdue && !activeCallout && !ongoingCallout) return null;

    return (
      <div className="space-y-3">
        {isOverdue && (
          <div className="passport-print-section flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/70 text-xs text-rose-900 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-semibold text-rose-900 dark:text-rose-100">
                Statutory / PPM Maintenance Overdue
              </div>
              <p className="text-rose-800 dark:text-rose-300 mt-0.5 leading-relaxed">
                Scheduled Next Due Date was{' '}
                <strong className="font-mono tabular-nums font-semibold">{asset.nextDueDate}</strong>.
                Inspection or contractor sign-off is required to maintain estate compliance.
              </p>
            </div>
          </div>
        )}

        {activeCallout && (
          <div className="passport-print-section flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/80 text-xs text-rose-950 dark:text-rose-100">
            <div className="flex items-start gap-2.5 min-w-0">
              <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-rose-900 dark:text-rose-100">
                    Active Callout Dispatched
                  </span>
                  <span className="text-rose-300 dark:text-rose-700">·</span>
                  <span className="font-mono font-semibold text-rose-800 dark:text-rose-200">
                    {activeCallout.referenceNumber}
                  </span>
                  <span className="text-rose-300 dark:text-rose-700">·</span>
                  <span className="font-medium text-rose-800 dark:text-rose-300">
                    {activeCallout.priority} priority
                  </span>
                </div>
                <p className="text-rose-900 dark:text-rose-100 leading-relaxed">
                  {activeCallout.defectDescription}
                </p>
                <p className="text-[11px] text-rose-800/90 dark:text-rose-300">
                  {isInHouseCallout(activeCallout) ? 'Team:' : 'Contractor:'}{' '}
                  <strong className="font-semibold">{activeCallout.contractorName}</strong> ·
                  Dispatched{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(activeCallout.calloutDateTime).toLocaleString('en-GB', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </p>
              </div>
            </div>
            {onOpenCalloutModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCalloutModal(activeCallout);
                }}
                className="no-print px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer self-start sm:self-center whitespace-nowrap"
              >
                View Callout
              </button>
            )}
          </div>
        )}

        {!activeCallout && ongoingCallout && (
          <div className="passport-print-section flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 text-xs text-amber-950 dark:text-amber-100">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-amber-900 dark:text-amber-100">
                    Ongoing Defect / Return Required
                  </span>
                  <span className="text-amber-300 dark:text-amber-700">·</span>
                  <span className="font-mono font-semibold text-amber-800 dark:text-amber-200">
                    {ongoingCallout.referenceNumber}
                  </span>
                  <span className="text-amber-300 dark:text-amber-700">·</span>
                  <span className="font-medium text-amber-800 dark:text-amber-300">
                    {ongoingCallout.attendingEngineerName || ongoingCallout.contractorName}
                  </span>
                </div>
                <p className="text-amber-900 dark:text-amber-100 leading-relaxed">
                  {ongoingCallout.defectDescription}
                </p>
                {ongoingCallout.unresolvedReason && (
                  <p className="text-[11px] text-amber-800/90 dark:text-amber-300">
                    <strong className="font-semibold">Reason:</strong> {ongoingCallout.unresolvedReason}
                    {ongoingCallout.partsRequired ? ` · Parts: ${ongoingCallout.partsRequired}` : ''}
                  </p>
                )}
              </div>
            </div>
            {onOpenCalloutModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCalloutModal(ongoingCallout);
                }}
                className="no-print px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer self-start sm:self-center whitespace-nowrap"
              >
                View Defect
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderDetailsSection = () => (
    <div className="passport-print-section space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Asset Identification &amp; Classification
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Core equipment tag, location hierarchy, discipline mapping, and mobile QR tag.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-5 items-start">
        <div className="flex-1 min-w-0 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Asset Code / Tag</span>
            <div className={`${READONLY_FIELD_CLASS} font-mono font-semibold flex items-center justify-between gap-2`}>
              <span className="truncate">{asset.assetCode}</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="no-print text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
                title="Copy Asset Code"
                aria-label="Copy Asset Code"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Asset Status</span>
            <div className={READONLY_FIELD_CLASS}>
              <span
                className={
                  asset.assetStatus === 'Active'
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-slate-700 dark:text-slate-300'
                }
              >
                {asset.assetStatus}
              </span>
            </div>
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Asset Description</span>
            <div className={`${READONLY_FIELD_CLASS} font-medium`}>
              {asset.assetDescription || 'Unnamed Asset'}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Building / Premise</span>
            <div className={READONLY_FIELD_CLASS}>{asset.building || 'Unassigned'}</div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Location / Room</span>
            <div className={READONLY_FIELD_CLASS}>{asset.location || 'Not specified'}</div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Asset System / Discipline</span>
            <div className={READONLY_FIELD_CLASS}>
              {toNaturalLanguageSystem(asset.assetSystem)}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className={FIELD_LABEL_CLASS}>Asset Group &amp; Quantity</span>
            <div className={`${READONLY_FIELD_CLASS} flex items-center justify-between gap-2`}>
              <span className="truncate">{asset.assetGroup || 'Physical Asset'}</span>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                Qty {asset.assetQuantity || 1}
              </span>
            </div>
          </div>
        </div>

        {/* Live QR Tag Panel */}
        <div className="shrink-0 w-full md:w-44 p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 flex flex-col items-center text-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code for ${asset.assetCode}`}
              className="w-28 h-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1.5"
            />
          ) : (
            <div className="w-28 h-28 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700">
              <QrCode className="w-7 h-7 text-slate-400" />
            </div>
          )}
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-2.5">
            Mobile QR Tag
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Scan to open passport
          </span>
          {onOpenStickerPrint && (
            <button
              type="button"
              onClick={() => onOpenStickerPrint(asset)}
              className="no-print mt-2.5 w-full px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Print Tag Sticker
            </button>
          )}
        </div>
      </div>

      {/* Compact Quick Summary Strip (visible on Overview tab so users see key compliance & PPM at a glance) */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('ppm')}
            className="text-left p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Next PPM Due
            </div>
            <div
              className={`text-sm font-mono tabular-nums font-semibold mt-0.5 ${
                isOverdue
                  ? 'text-rose-700 dark:text-rose-400'
                  : isDueSoon
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {asset.nextDueDate || 'Not Scheduled'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {asset.ppmFrequency}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className="text-left p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              SFG20 Tier
            </div>
            <div className={`text-sm font-semibold mt-0.5 ${getTierTextClass(asset.sfg20Tier)}`}>
              {asset.sfg20Tier}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
              Schedule {sfgCode}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className="text-left p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              BSRIA Risk
            </div>
            <div className={`text-sm font-semibold mt-0.5 ${getRiskTextClass(asset.bsriaRisk)}`}>
              {asset.bsriaRisk}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
              Score {riskScore} / 5
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className="text-left p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Audit History
            </div>
            <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {totalAuditCount} record{totalAuditCount === 1 ? '' : 's'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {linkedCallouts.length} callout{linkedCallouts.length === 1 ? '' : 's'} ·{' '}
              {maintenanceLogs.length} PPM
            </div>
          </button>
        </div>
      )}
    </div>
  );

  const renderPpmSection = () => (
    <div className="passport-print-section space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Planned Preventative Maintenance (PPM) Schedule
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configured service intervals, upcoming due dates, and SFG20 guidance scope.
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-300">
          SFG20 {sfgCode}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className={FIELD_LABEL_CLASS}>PPM Frequency Interval</span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {asset.ppmFrequency === sfgRecFreq
                ? 'SFG20 Aligned'
                : `SFG20 Baseline: ${sfgRecFreq}`}
            </span>
          </div>
          <div className={`${READONLY_FIELD_CLASS} font-medium`}>{asset.ppmFrequency}</div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className={FIELD_LABEL_CLASS}>Next Due Date</span>
            {isOverdue ? (
              <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                Overdue
              </span>
            ) : isDueSoon ? (
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                Due &le;30 days
              </span>
            ) : (
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                On schedule
              </span>
            )}
          </div>
          <div
            className={`${READONLY_FIELD_CLASS} font-mono tabular-nums font-semibold ${
              isOverdue
                ? 'border-rose-300 dark:border-rose-700 bg-rose-50/50 dark:bg-rose-950/25 text-rose-800 dark:text-rose-300'
                : isDueSoon
                ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/25 text-amber-800 dark:text-amber-300'
                : ''
            }`}
          >
            {asset.nextDueDate || 'Not Scheduled'}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>Last Completed Date</span>
          <div className={`${READONLY_FIELD_CLASS} font-mono tabular-nums`}>
            {asset.lastCompletedDate || 'Initial Baseline'}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>Estimated Labour Time</span>
          <div className={`${READONLY_FIELD_CLASS} font-mono tabular-nums`}>
            {asset.estimatedHours || 1} hour{(asset.estimatedHours || 1) === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* SFG20 Task Guidance Box */}
      <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>
            SFG20 Guidance &amp; Task Scope ({sfgCode}: {sfgMeaning})
          </span>
        </div>
        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
          {sfgFreqExplanation}
          {asset.maintenanceNotes ? ` Special Instructions: ${asset.maintenanceNotes}` : ''}
        </p>
        {asset.permitRequired && asset.permitRequired !== 'None' && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Permit to Work Required: {asset.permitRequired}</span>
          </div>
        )}
      </div>
    </div>
  );

  const renderComplianceSection = () => (
    <div className="passport-print-section space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          SFG20 Compliance Tier &amp; BSRIA Risk Framework
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Statutory obligations, maintenance standard schedules, and asset criticality rating.
        </p>
      </div>

      <div className="space-y-4">
        {/* SFG20 Compliance Tier */}
        <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className={FIELD_LABEL_CLASS}>SFG20 Compliance Tier</span>
            <span className={`text-sm font-semibold ${getTierTextClass(asset.sfg20Tier)}`}>
              {asset.sfg20Tier}
            </span>
          </div>

          {asset.sfg20Tier === 'Statutory' && (
            <div className="flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200 bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>
                <strong>Statutory:</strong> Legally mandated inspection under UK Law (LOLER, Gas
                Safety, BS 5839 Fire, ACOP L8 Legionella, BS 5266 Emergency Lighting).
              </span>
            </div>
          )}
          {asset.sfg20Tier === 'Mandatory' && (
            <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Mandatory:</strong> Critical to manufacturer warranty, business continuity,
                and operational efficiency (AHU Filters, Chillers, Booster Pumps).
              </span>
            </div>
          )}
          {asset.sfg20Tier === 'Discretionary' && (
            <div className="flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200 bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
              <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                <strong>Discretionary:</strong> Good-practice preventative maintenance for asset
                longevity, condition, and non-critical equipment.
              </span>
            </div>
          )}
        </div>

        {/* SFG20 Schedule Code */}
        <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className={FIELD_LABEL_CLASS}>SFG20 Schedule Code &amp; Discipline</span>
            <span className="font-mono font-semibold text-xs text-blue-700 dark:text-blue-300">
              {sfgCode}
            </span>
          </div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{sfgMeaning}</div>
        </div>

        {/* BSRIA Criticality Risk Rating */}
        <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <span className={FIELD_LABEL_CLASS}>BSRIA Criticality Risk Rating</span>
              <p className={`text-sm font-semibold mt-1 ${getRiskTextClass(asset.bsriaRisk)}`}>
                {asset.bsriaRisk} Risk
              </p>
            </div>
            <div className="flex items-center gap-3 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Risk Score
              </span>
              <span className="font-mono tabular-nums text-sm font-semibold text-blue-700 dark:text-blue-300">
                {riskScore} / 5
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderOwnershipSection = () => (
    <div className="passport-print-section space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Operational Ownership &amp; Permits (CLOC)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Responsible person, assigned service provider, permit requirements, and emergency contact.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>Assigned Team / Contractor</span>
          <div className={`${READONLY_FIELD_CLASS} font-medium`}>
            {asset.assignedTo || 'In-House Estates'}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>CLOC Responsible Lead</span>
          <div className={READONLY_FIELD_CLASS}>
            {asset.clocOwner || 'Estates Responsible Person'}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>Permit to Work Requirement</span>
          <div className={READONLY_FIELD_CLASS}>
            {asset.permitRequired && asset.permitRequired !== 'None' ? (
              <span className="font-semibold text-rose-700 dark:text-rose-400">
                {asset.permitRequired}
              </span>
            ) : (
              'None required'
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={FIELD_LABEL_CLASS}>Maintenance Instructions</span>
          <div className={READONLY_FIELD_CLASS}>
            {asset.maintenanceNotes || 'Standard SFG20 checklist'}
          </div>
        </div>
      </div>

      {/* Approved Contractor Details Card */}
      {matchedContractor && (
        <div
          id="passport-contractor-card"
          className={`p-4 rounded-xl border space-y-3.5 text-xs ${
            matchedContractor.status === 'Suspended'
              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
              : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {matchedContractor.companyName}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                    Ref {matchedContractor.accountNumber}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span
                    className={`font-semibold ${
                      matchedContractor.status === 'Active'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : matchedContractor.status === 'Suspended'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {matchedContractor.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {matchedContractor.tradeCategory} · {matchedContractor.slaLevel || 'Standard Terms'}
                </p>
              </div>
            </div>

            {onOpenContractorPassport && (
              <button
                id="passport-view-contractor-info-btn"
                type="button"
                onClick={() => onOpenContractorPassport(matchedContractor)}
                className="no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                title="View full contractor information passport"
              >
                <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Contractor Profile</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Primary Contact
              </div>
              <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{matchedContractor.primaryContactName}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <a
                  href={`tel:${matchedContractor.officePhone.replace(/\s+/g, '')}`}
                  className="font-mono tabular-nums hover:text-blue-700 dark:hover:text-blue-400 hover:underline"
                >
                  {matchedContractor.officePhone}
                </a>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Service Agreement &amp; Email
              </div>
              <div className="font-medium text-slate-900 dark:text-slate-100">
                {matchedContractor.slaLevel || 'Standard Terms'}
              </div>
              {matchedContractor.email && (
                <a
                  href={`mailto:${matchedContractor.email}`}
                  className="text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1.5 truncate"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{matchedContractor.email}</span>
                </a>
              )}
            </div>
          </div>

          {/* 24/7 Out-of-Hours Line */}
          <div className="p-3 rounded-lg bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <div>
                <div className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                  24/7 Out-of-Hours Emergency Escalation
                </div>
                <div className="font-mono tabular-nums text-sm font-semibold text-rose-950 dark:text-rose-100">
                  {matchedContractor.emergencyPhone}
                </div>
              </div>
            </div>

            <a
              href={`tel:${matchedContractor.emergencyPhone.replace(/\s+/g, '')}`}
              className="no-print px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Emergency Line</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );

  const renderLogsSection = () => (
    <div className="passport-print-section space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Audit Trail</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({unifiedAuditTimeline.length})
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unified chronological log of reactive callouts and completed PPM service records.
          </p>
        </div>

        <div className="no-print flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setHistoryFilter('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                historyFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({totalAuditCount})
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('callouts')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                historyFilter === 'callouts'
                  ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PhoneCall className="w-3 h-3" />
              <span>Callouts ({linkedCallouts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('ppm')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                historyFilter === 'ppm'
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              PPM &amp; Service ({maintenanceLogs.length})
            </button>
          </div>

          {onOpenMaintenanceLog && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMaintenanceLog(asset);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Manage in Editor</span>
            </button>
          )}
        </div>
      </div>

      {unifiedAuditTimeline.length === 0 ? (
        <div className="p-8 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-slate-500 dark:text-slate-400 space-y-1.5">
          <History className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {historyFilter === 'callouts'
              ? 'No reactive callouts logged for this asset'
              : historyFilter === 'ppm'
              ? 'No PPM or service logs recorded yet'
              : 'No maintenance logs or callouts recorded yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {historyFilter === 'callouts'
              ? 'Reactive faults and contractor callouts raised against this asset appear here automatically.'
              : 'Completed PPM visits, statutory certificates, and reactive callouts will appear in this audit trail.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {unifiedAuditTimeline.map((entry) => {
            if (entry.kind === 'callout') {
              const callout = entry.callout;
              const calloutDate = new Date(callout.calloutDateTime);

              return (
                <div
                  key={`passport-callout-${callout.id}`}
                  className="rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-x-2 gap-y-1 flex-wrap text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Callout</span>
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {callout.referenceNumber}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`font-semibold ${
                          callout.status === 'active'
                            ? 'text-blue-700 dark:text-blue-400'
                            : callout.status === 'ongoing'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {callout.status === 'active'
                          ? 'Dispatched'
                          : callout.status === 'ongoing'
                          ? 'Ongoing Defect'
                          : 'Closed'}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-600 dark:text-slate-400">{callout.priority}</span>
                    </div>

                    <div className="no-print flex items-center gap-1.5">
                      {onOpenCalloutModal && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenCalloutModal(callout);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Full Slip</span>
                        </button>
                      )}
                      {onOpenMaintenanceLog && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenMaintenanceLog(asset, callout);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>In Editor</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {calloutDate.toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          {calloutDate.toLocaleTimeString('en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {isInHouseCallout(callout) ? 'Team:' : 'Contractor:'}{' '}
                          <strong className="font-medium text-slate-800 dark:text-slate-200">
                            {callout.contractorName}
                            {isInHouseCallout(callout) && callout.assignedEngineerName
                              ? ` (${callout.assignedEngineerName})`
                              : ''}
                          </strong>
                        </span>
                      </span>
                    </div>

                    <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                      <span className="font-semibold text-rose-700 dark:text-rose-400 mr-1.5">
                        Fault reported:
                      </span>
                      {callout.defectDescription}
                    </div>

                    {(callout.contractorAttended ||
                      callout.status === 'closed' ||
                      callout.status === 'ongoing') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-lg bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                          <div className="font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 shrink-0" />
                            <span>Site Attendance</span>
                          </div>
                          {callout.contractorAttended ? (
                            <p className="text-slate-700 dark:text-slate-300">
                              Engineer:{' '}
                              <strong>
                                {callout.attendingEngineerName || 'Contractor Engineer'}
                              </strong>
                            </p>
                          ) : (
                            <p className="text-slate-500 dark:text-slate-400 italic">
                              Awaiting attendance on site.
                            </p>
                          )}
                        </div>

                        {callout.status === 'closed' && (
                          <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/70 space-y-1">
                            <div className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>Resolution</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                              {callout.resolutionNotes || 'Signed off and closed.'}
                            </p>
                          </div>
                        )}

                        {callout.status === 'ongoing' && (
                          <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/70 space-y-1">
                            <div className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 shrink-0" />
                              <span>Ongoing Follow-Up</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                              {callout.unresolvedReason || 'Return visit required.'}
                              {callout.partsRequired ? ` · Parts: ${callout.partsRequired}` : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            const { log, index } = entry;
            return (
              <div
                key={log.id || index}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-x-2 gap-y-1 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                      <CalendarCheck2 className="w-3.5 h-3.5" />
                      <span>PPM / Service</span>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {log.completedDate}
                    </span>
                    {log.workOrderNumber && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          WO #{log.workOrderNumber}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {log.conditionFound || 'Satisfactory'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {log.performedBy && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        Technician:{' '}
                        <strong className="font-medium text-slate-800 dark:text-slate-200">
                          {log.performedBy}
                        </strong>
                      </span>
                    </div>
                  )}
                  <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2.5 rounded-lg border border-slate-100 dark:border-slate-700/70 whitespace-pre-wrap">
                    {log.notes}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <SlideOverDrawer
      id="asset-passport-modal-overlay"
      panelId="asset-passport-modal-card"
      size="3xl"
      isMaximized={isMaximized}
      ariaLabel={`Asset Passport for ${asset.assetCode}`}
      onClose={onClose}
      backdropClassName="print:bg-white"
      panelClassName="print:bg-white text-slate-900 dark:text-slate-100 print:text-slate-900"
    >
      {/* Clean Drawer Header — matching CAFM Editor */}
      <header
        id="asset-passport-modal-header"
        className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Quiet metadata kicker */}
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 inline-flex items-center gap-1">
                <span>{asset.assetCode}</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="no-print text-slate-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                  title="Copy Asset Code"
                  aria-label="Copy Asset Code"
                >
                  {copiedCode ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </span>
              {asset.building && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                    {asset.building}
                  </span>
                </>
              )}
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-medium">{asset.sfg20Tier}</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Read-Only Passport
              </span>
            </div>

            {/* Primary Asset Title + Inline Schedule Status */}
            <div className="flex items-start flex-wrap gap-2">
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug break-words">
                {asset.assetDescription || 'Unnamed Asset'}
              </h2>
              {isOverdue && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400 shrink-0 mt-0.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Overdue PPM</span>
                </span>
              )}
              {isDueSoon && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 shrink-0 mt-0.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>Due within 30 days</span>
                </span>
              )}
            </div>
          </div>

          {/* Header Utility Actions — matching CAFM Editor */}
          <div className="no-print flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              id="passport-copy-link-btn"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Copy mobile QR scan link"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Share Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Export Asset Compliance Passport & Audit PDF"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close Asset Passport"
              aria-label="Close Asset Passport"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Clean Underline Tab Navigation — matching CAFM Editor */}
      <nav
        aria-label="Asset passport sections"
        className="no-print shrink-0 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-3 px-3 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px ${
                  isActive
                    ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono tabular-nums text-[11px] leading-none font-semibold ${
                      isActive
                        ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
                {tab.alertDot && (
                  <span
                    className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                    title={`${openCalloutsCount} active or ongoing callout${
                      openCalloutsCount === 1 ? '' : 's'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Scrollable Body Content — matching CAFM Editor */}
      <div
        id="asset-passport-modal-body"
        className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 print:bg-white"
      >
        {renderAlertBanners()}

        {/* Active Tab View (screen) + All Sections Visible on Print */}
        <div className={activeTab === 'overview' ? 'block' : 'hidden print:block'}>
          {renderDetailsSection()}
        </div>

        <div className={activeTab === 'ppm' ? 'block' : 'hidden print:block'}>
          {renderPpmSection()}
        </div>

        <div className={activeTab === 'compliance' ? 'block' : 'hidden print:block'}>
          {renderComplianceSection()}
        </div>

        <div className={activeTab === 'ownership' ? 'block' : 'hidden print:block'}>
          {renderOwnershipSection()}
        </div>

        <div className={activeTab === 'logs' ? 'block' : 'hidden print:block'}>
          {renderLogsSection()}
        </div>
      </div>

      {/* Sticky Bottom Action Footer — matching CAFM Editor */}
      <footer
        id="asset-passport-modal-footer"
        className="no-print shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left Secondary Utilities */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              id="passport-print-page-btn"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Print this Asset Passport for physical documentation"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Export Asset Compliance Passport & Audit PDF"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>PDF</span>
            </button>

            {onOpenStickerPrint && (
              <button
                type="button"
                onClick={() => onOpenStickerPrint(asset)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Generate & Print QR Code Sticker for Physical Tagging"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>QR Tag</span>
              </button>
            )}

            {onLogNewCallout && (
              <button
                type="button"
                id="passport-log-callout-btn"
                onClick={() => {
                  onClose();
                  onLogNewCallout(asset);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="Log reactive job or contractor callout for this asset"
              >
                <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Log Job</span>
              </button>
            )}
          </div>

          {/* Right Primary Actions */}
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {onCompletePpm && (
              <button
                type="button"
                id="passport-complete-ppm-btn"
                onClick={() => onCompletePpm(asset)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
                title="Mark PPM done, log maintenance record, and move next due date"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark PPM Done</span>
              </button>
            )}

            {(onOpenEdit || onOpenFullEditor) && (
              <button
                type="button"
                id="passport-open-editor-btn"
                onClick={handleOpenEditor}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Open in CAFM Editor</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </footer>
    </SlideOverDrawer>
  );
};
