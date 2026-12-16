import React, { useState, useMemo, useEffect } from 'react';
import { 
  PhoneCall, 
  Wrench, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Search, 
  Plus, 
  Download, 
  Building2, 
  Filter, 
  MapPin, 
  Calendar, 
  User, 
  Eye, 
  Edit3, 
  Trash2, 
  Package, 
  ShieldAlert, 
  ExternalLink,
  ChevronRight,
  Flame,
  ArrowUpRight,
  X,
  Layers,
  RotateCcw,
  Table as TableIcon,
  LayoutGrid,
  QrCode,
  Inbox,
  Camera,
  ArrowRight,
  History
} from 'lucide-react';
import { CalloutRecord, CalloutStatus, CalloutPriority, AssetItem, ContractorSupplier } from '../../types';
import { PublicReactiveReport, TenantBrandingSettings } from '../../types/tenantPortal';
import { isUnassignedBuilding } from '../../utils/assetSystems';
import { buildAssetLookupIndex, findAssetForCallout } from '../../utils/calloutAssetLink';
import {
  IN_HOUSE_CONTRACTOR_ID,
  IN_HOUSE_CONTRACTOR_NAME,
  isInHouseCallout,
} from '../../utils/calloutStorage';
import { MonthlyCalloutChart } from './MonthlyCalloutChart';
import { QrPortalStudioView } from './QrPortalStudioView';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface CalloutLogViewProps {
  callouts: CalloutRecord[];
  onOpenNewCallout: () => void;
  onOpenUpdateModal: (callout: CalloutRecord) => void;
  onOpenDetailModal: (callout: CalloutRecord) => void;
  onOpenAssetCard?: (asset: AssetItem) => void;
  onOpenAssetMaintenanceLog?: (asset: AssetItem, callout?: CalloutRecord) => void;
  onDeleteCallout: (id: string) => void;
  onResetSampleCallouts?: () => void;
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  buildings?: string[];
  tenantId?: string;
  tenantBranding?: TenantBrandingSettings;
  onTenantBrandingSaved?: (next: TenantBrandingSettings) => void;
  publicReports?: PublicReactiveReport[];
  onUpdatePublicReportStatus?: (
    report: PublicReactiveReport,
    status: 'active' | 'ongoing' | 'closed'
  ) => void;
  onConvertPublicReportToCallout?: (report: PublicReactiveReport) => void;
  onPublicReportSubmitted?: (report: PublicReactiveReport) => void;
  isAdmin?: boolean;
  isDemoMode?: boolean;
  currentUserLabel?: string;
  initialSubTab?: 'log' | 'qr-studio';
  initialQrAssetId?: string | null;
  onConsumeInitialSubTab?: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const CalloutLogView: React.FC<CalloutLogViewProps> = ({
  callouts,
  onOpenNewCallout,
  onOpenUpdateModal,
  onOpenDetailModal,
  onOpenAssetCard,
  onOpenAssetMaintenanceLog,
  onDeleteCallout,
  onResetSampleCallouts,
  contractors,
  assets,
  buildings,
  tenantId,
  tenantBranding,
  onTenantBrandingSaved,
  publicReports = [],
  onUpdatePublicReportStatus,
  onConvertPublicReportToCallout,
  onPublicReportSubmitted,
  isAdmin = false,
  isDemoMode = false,
  currentUserLabel,
  initialSubTab = 'log',
  initialQrAssetId = null,
  onConsumeInitialSubTab,
}) => {
  // Reactive dashboard sub-tab: 'log' | 'qr-studio'
  const [subTab, setSubTab] = useState<'log' | 'qr-studio'>(initialSubTab);
  const [studioInitialAssetId, setStudioInitialAssetId] = useState<string | null>(initialQrAssetId);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab === 'qr-studio') {
      setSubTab('qr-studio');
      if (initialQrAssetId) {
        setStudioInitialAssetId(initialQrAssetId);
      }
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, initialQrAssetId, onConsumeInitialSubTab]);

  // Navigation Tabs: 'all' | 'active' | 'ongoing' | 'closed'
  const [activeTab, setActiveTab] = useState<'all' | CalloutStatus>('all');

  // View format: structured Table or expanded Cards (defaults to table)
  const [viewFormat, setViewFormat] = useState<'table' | 'cards'>('table');

  // Year and Month Filter (from chart or controls)
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);

  // Search & Secondary Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedContractor, setSelectedContractor] = useState<string>('all');
  const [calloutToDelete, setCalloutToDelete] = useState<CalloutRecord | null>(null);

  useBodyScrollLock(Boolean(calloutToDelete || previewPhotoUrl));

  const openPublicReports = useMemo(
    () => publicReports.filter((r) => r.status !== 'closed'),
    [publicReports]
  );

  const assetIndex = useMemo(() => buildAssetLookupIndex(assets), [assets]);

  const findLinkedAssetForCallout = (callout: CalloutRecord): AssetItem | null => {
    return findAssetForCallout(callout, assetIndex, { allowFallback: true });
  };

  const findLinkedAssetForReport = (report: PublicReactiveReport): AssetItem | null => {
    return findAssetForCallout(
      {
        id: report.id,
        referenceNumber: report.referenceNumber,
        assetId: report.assetId,
        assetCode: report.assetCode,
        assetDescription: report.assetDescription,
        building: report.site,
        location: report.location,
        tradeCategory: report.category,
        defectDescription: report.description,
      },
      assetIndex,
      { allowFallback: Boolean(report.assetId || report.assetCode) }
    );
  };

  // All buildings strictly scoped to the active company's register and callouts
  const availableBuildings = useMemo(() => {
    const set = new Set<string>();
    if (buildings && buildings.length > 0) {
      for (const b of buildings) {
        if (b && !isUnassignedBuilding(b)) set.add(b.trim());
      }
    }
    for (const a of assets) {
      if (a.building && !isUnassignedBuilding(a.building)) {
        set.add(a.building.trim());
      }
    }
    for (const c of callouts) {
      if (c.building && !isUnassignedBuilding(c.building)) {
        set.add(c.building.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [buildings, assets, callouts]);

  // Callouts in the selected year (for baseline count & stats)
  const calloutsInYear = useMemo(() => {
    return callouts.filter((c) => {
      const d = new Date(c.calloutDateTime);
      return d.getFullYear() === selectedYear;
    });
  }, [callouts, selectedYear]);

  // Overall counts for tabs (filtered by selected month if active)
  const basePool = useMemo(() => {
    if (selectedMonth === null) return calloutsInYear;
    return calloutsInYear.filter((c) => new Date(c.calloutDateTime).getMonth() === selectedMonth);
  }, [calloutsInYear, selectedMonth]);

  const totalTabCount = basePool.length;

  const { activeCount, ongoingCount, closedCount } = useMemo(() => {
    let active = 0;
    let ongoing = 0;
    let closed = 0;
    for (const c of basePool) {
      if (c.status === 'active') active++;
      else if (c.status === 'ongoing') ongoing++;
      else if (c.status === 'closed') closed++;
    }
    return { activeCount: active, ongoingCount: ongoing, closedCount: closed };
  }, [basePool]);

  // Overall total callouts across all years
  const allTimeTotal = callouts.length;
  const { allTimeActive, allTimeOngoing, allTimeClosed } = useMemo(() => {
    let active = 0;
    let ongoing = 0;
    let closed = 0;
    for (const c of callouts) {
      if (c.status === 'active') active++;
      else if (c.status === 'ongoing') ongoing++;
      else if (c.status === 'closed') closed++;
    }
    return { allTimeActive: active, allTimeOngoing: ongoing, allTimeClosed: closed };
  }, [callouts]);

  // Filtered list based on active tab, month filter, and search criteria
  const filteredCallouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return basePool
      .filter((c) => {
        // Tab filter
        if (activeTab !== 'all' && c.status !== activeTab) return false;

        // Secondary dropdown filters
        if (selectedBuilding !== 'all') {
          if (selectedBuilding === 'UNASSIGNED') {
            if (!isUnassignedBuilding(c.building)) return false;
          } else if (c.building !== selectedBuilding) {
            return false;
          }
        }
        if (selectedPriority !== 'all' && c.priority !== selectedPriority) return false;
        if (selectedContractor !== 'all') {
          if (selectedContractor === IN_HOUSE_CONTRACTOR_ID) {
            if (!isInHouseCallout(c)) return false;
          } else if (c.contractorId !== selectedContractor) {
            return false;
          }
        }

        // Text search (early return if empty, otherwise search string fields)
        if (q) {
          return (
            c.referenceNumber.toLowerCase().includes(q) ||
            c.assetCode.toLowerCase().includes(q) ||
            c.assetDescription.toLowerCase().includes(q) ||
            c.contractorName.toLowerCase().includes(q) ||
            c.defectDescription.toLowerCase().includes(q) ||
            Boolean(c.assignedEngineerName?.toLowerCase().includes(q)) ||
            Boolean(c.attendingEngineerName?.toLowerCase().includes(q)) ||
            Boolean(c.location?.toLowerCase().includes(q)) ||
            Boolean(c.unresolvedReason?.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => new Date(b.calloutDateTime).getTime() - new Date(a.calloutDateTime).getTime());
  }, [basePool, activeTab, searchQuery, selectedBuilding, selectedPriority, selectedContractor]);

  // Export Callout log to CSV
  const handleExportCsv = () => {
    const headers = [
      'Reference',
      'Status',
      'Priority',
      'Callout Date Time',
      'Asset Code',
      'Asset Description',
      'Building',
      'Location',
      'Assignment Type',
      'Contractor / Team',
      'Assigned Engineer',
      'Trade',
      'Contractor Phone',
      'Defect Description',
      'Contractor Attended',
      'Attended Date Time',
      'Attending Engineer',
      'Engineer Notes',
      'Unresolved Reason',
      'Parts Required',
      'Temporary Mitigations',
      'Next Scheduled Visit',
      'Resolved Date Time',
      'Resolution Notes',
      'Signed Off By',
      'Logged By'
    ];

    const rows = filteredCallouts.map((c) => [
      `"${c.referenceNumber}"`,
      `"${c.status}"`,
      `"${c.priority}"`,
      `"${c.calloutDateTime}"`,
      `"${c.assetCode}"`,
      `"${c.assetDescription.replace(/"/g, '""')}"`,
      `"${c.building}"`,
      `"${(c.location || '').replace(/"/g, '""')}"`,
      `"${isInHouseCallout(c) ? 'In-House Engineer Team' : 'External Contractor'}"`,
      `"${c.contractorName.replace(/"/g, '""')}"`,
      `"${(c.assignedEngineerName || '').replace(/"/g, '""')}"`,
      `"${c.tradeCategory || ''}"`,
      `"${c.contractorPhone || ''}"`,
      `"${c.defectDescription.replace(/"/g, '""')}"`,
      `"${c.contractorAttended ? 'Yes' : 'No'}"`,
      `"${c.attendedDateTime || ''}"`,
      `"${(c.attendingEngineerName || '').replace(/"/g, '""')}"`,
      `"${(c.engineerNotes || '').replace(/"/g, '""')}"`,
      `"${(c.unresolvedReason || '').replace(/"/g, '""')}"`,
      `"${(c.partsRequired || '').replace(/"/g, '""')}"`,
      `"${(c.temporaryMitigations || '').replace(/"/g, '""')}"`,
      `"${c.nextScheduledVisit || ''}"`,
      `"${c.resolvedDateTime || ''}"`,
      `"${(c.resolutionNotes || '').replace(/"/g, '""')}"`,
      `"${c.signedOffBy || ''}"`,
      `"${c.loggedBy}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const monthSuffix = selectedMonth !== null ? `_${MONTH_NAMES[selectedMonth]}` : '';
    link.setAttribute('download', `Estates_CAFM_Callouts_${selectedYear}${monthSuffix}_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header & Actions */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                Contractor Callouts
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {tenantBranding?.companyName || 'Estates CAFM'}
              </span>
            </div>
            <h1 className="text-2xl font-black text-slate-950 dark:text-white tracking-tight flex items-center gap-2.5">
              {subTab === 'qr-studio' ? (
                <QrCode className="w-6 h-6 text-teal-600 dark:text-teal-400" />
              ) : (
                <PhoneCall className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              )}
              {subTab === 'qr-studio'
                ? 'QR Portals & Printable Sticker Studio'
                : 'Contractor Callouts & Defect Log'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              {subTab === 'qr-studio'
                ? 'Customize your white-labeled public fault reporting page, copy company portal links, and print scannable location or asset QR stickers.'
                : 'Track reactive contractor and in-house engineer dispatch, site attendance, diagnostic findings, ongoing parts orders, and completion sign-offs.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {subTab === 'log' && onResetSampleCallouts && (
              <button
                type="button"
                onClick={onResetSampleCallouts}
                className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Reset and reload all 75 realistic sample callouts across 2026"
              >
                <RotateCcw className="w-4 h-4 text-slate-500" />
                Restore 75 Callouts
              </button>
            )}
            {subTab === 'log' && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Export Callout Register to CSV"
              >
                <Download className="w-4 h-4 text-slate-500" />
                Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewCallout}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition flex items-center gap-2 cursor-pointer shadow-xs hover:shadow"
            >
              <Plus className="w-4 h-4" />
              Log New Callout
            </button>
          </div>
        </div>

        {/* Reactive Module Sub-Tabs */}
        {tenantId && tenantBranding && onTenantBrandingSaved && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                id="reactive-subtab-log"
                onClick={() => setSubTab('log')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  subTab === 'log'
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Contractor Callouts Log</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {allTimeTotal}
                </span>
              </button>

              <button
                type="button"
                id="reactive-subtab-qr-studio"
                onClick={() => setSubTab('qr-studio')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                  subTab === 'qr-studio'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR Portals &amp; Stickers</span>
                {openPublicReports.length > 0 && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      subTab === 'qr-studio'
                        ? 'bg-white/20 text-white'
                        : 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300'
                    }`}
                  >
                    {openPublicReports.length} new
                  </span>
                )}
              </button>
            </div>

            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Portal slug: <strong className="text-slate-700 dark:text-slate-200">?portal={tenantBranding.tenantSlug}</strong>
            </span>
          </div>
        )}
      </div>

      {subTab === 'qr-studio' && tenantId && tenantBranding && onTenantBrandingSaved ? (
        <QrPortalStudioView
          tenantId={tenantId}
          branding={tenantBranding}
          onBrandingSaved={onTenantBrandingSaved}
          assets={assets}
          buildings={availableBuildings}
          callouts={callouts}
          publicReports={publicReports}
          isAdmin={isAdmin}
          isDemoMode={isDemoMode}
          currentUserLabel={currentUserLabel}
          initialAssetId={studioInitialAssetId}
          onPublicReportSubmitted={onPublicReportSubmitted}
        />
      ) : (
        <>
          {/* Incoming QR Portal Submissions Inbox */}
          {publicReports.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-800/80 shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-teal-50/70 dark:bg-teal-950/40 border-b border-teal-100 dark:border-teal-900/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <h2 className="text-xs font-black uppercase tracking-wider text-teal-950 dark:text-teal-100">
                    Incoming QR Portal Reports
                  </h2>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-teal-700 text-white">
                    {openPublicReports.length} open / {publicReports.length} total
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('qr-studio')}
                  className="text-[11px] font-bold text-teal-800 dark:text-teal-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Manage QR Portal &amp; Stickers</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {publicReports.slice(0, 8).map((report) => (
                  <div
                    key={report.id}
                    className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {report.photoThumbnail ? (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoUrl(report.photoThumbnail || null)}
                          className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 cursor-pointer hover:opacity-90"
                          title="View reporter photo"
                        >
                          <img
                            src={report.photoThumbnail}
                            alt="Fault evidence"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-400">
                          <QrCode className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-black text-teal-800 dark:text-teal-300">
                            {report.referenceNumber}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                              report.urgency === 'Urgent'
                                ? 'bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {report.urgency}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
                            {report.category}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${
                              report.status === 'closed'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : report.status === 'ongoing'
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                            }`}
                          >
                            {report.status}
                          </span>
                          {report.photoThumbnail && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500">
                              <Camera className="w-3 h-3" /> Photo
                            </span>
                          )}
                        </div>
                        {(() => {
                          const linkedReportAsset = findLinkedAssetForReport(report);
                          if (linkedReportAsset && onOpenAssetCard) {
                            return (
                              <button
                                type="button"
                                onClick={() => onOpenAssetCard(linkedReportAsset)}
                                className="text-xs font-bold text-blue-700 dark:text-blue-300 hover:underline truncate inline-flex items-center gap-1 max-w-full cursor-pointer text-left"
                                title={`Open Asset Card (${linkedReportAsset.assetCode})`}
                              >
                                <span className="truncate">
                                  {`${linkedReportAsset.assetDescription} (${linkedReportAsset.assetCode})`}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                              </button>
                            );
                          }
                          return (
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {report.assetCode
                                ? `${report.assetDescription || report.assetCode} (${report.assetCode})`
                                : `${report.site} • ${report.location}`}
                            </p>
                          );
                        })()}
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                          {report.description}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {report.site} · {report.location}
                          {report.reporterName ? ` · Reported by ${report.reporterName}` : ''}
                          {report.reporterEmail ? ` (${report.reporterEmail})` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {onConvertPublicReportToCallout && report.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => onConvertPublicReportToCallout(report)}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition cursor-pointer"
                        >
                          Dispatch Callout
                        </button>
                      )}
                      {onUpdatePublicReportStatus && report.status !== 'ongoing' && report.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePublicReportStatus(report, 'ongoing')}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 border border-amber-200 dark:border-amber-800 rounded-lg transition cursor-pointer"
                        >
                          Mark Ongoing
                        </button>
                      )}
                      {onUpdatePublicReportStatus && report.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePublicReportStatus(report, 'closed')}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg transition cursor-pointer"
                        >
                          Close
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Callouts */}
        <div 
          onClick={() => setActiveTab('all')}
          className={`p-4 rounded-xl border transition cursor-pointer shadow-2xs ${
            activeTab === 'all'
              ? 'bg-slate-100/80 dark:bg-slate-800 border-slate-400 dark:border-slate-600 ring-2 ring-slate-400/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Callouts</span>
            <PhoneCall className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {allTimeTotal}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {selectedYear}: {calloutsInYear.length} recorded reactive jobs
          </p>
        </div>

        {/* Active Dispatched */}
        <div 
          onClick={() => setActiveTab('active')}
          className={`p-4 rounded-xl border transition cursor-pointer shadow-2xs ${
            activeTab === 'active'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700 ring-2 ring-blue-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between text-blue-700 dark:text-blue-300 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Active Dispatched</span>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-600"></span>
            </span>
          </div>
          <div className="text-2xl font-black text-blue-900 dark:text-blue-200 font-mono">
            {allTimeActive}
          </div>
          <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-1 font-medium">
            Awaiting contractor attendance
          </p>
        </div>

        {/* Ongoing Issues (Attended but Unresolved) */}
        <div 
          onClick={() => setActiveTab('ongoing')}
          className={`p-4 rounded-xl border transition cursor-pointer shadow-2xs ${
            activeTab === 'ongoing'
              ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Ongoing Issues</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-950 dark:text-amber-200 font-mono">
            {allTimeOngoing}
          </div>
          <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-1 font-medium">
            Attended • Awaiting parts/return visit
          </p>
        </div>

        {/* Closed & Resolved */}
        <div 
          onClick={() => setActiveTab('closed')}
          className={`p-4 rounded-xl border transition cursor-pointer shadow-2xs ${
            activeTab === 'closed'
              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 ring-2 ring-emerald-500/20'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Closed & Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-950 dark:text-emerald-200 font-mono">
            {allTimeClosed}
          </div>
          <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-1 font-medium">
            Signed off and returned to service
          </p>
        </div>
      </div>

      {/* Navigation Tabs (All, Active, Ongoing, Closed) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-slate-200 dark:border-slate-800 pb-1">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {/* Tab 0: All Callouts */}
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'all'
                ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            All Callouts
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
              activeTab === 'all'
                ? 'bg-slate-700 dark:bg-slate-300 text-white dark:text-slate-900'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}>
              {totalTabCount}
            </span>
          </button>

          {/* Tab 1: Active Callouts */}
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'active'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {activeTab === 'active' && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-200 opacity-75"></span>}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${activeTab === 'active' ? 'bg-white' : 'bg-blue-500'}`}></span>
            </span>
            Active Callouts
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
              activeTab === 'active' ? 'bg-blue-700 text-white' : 'bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300'
            }`}>
              {activeCount}
            </span>
          </button>

          {/* Tab 2: Ongoing Issues */}
          <button
            type="button"
            onClick={() => setActiveTab('ongoing')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'ongoing'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Ongoing Issues
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
              activeTab === 'ongoing' ? 'bg-amber-700 text-white' : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300'
            }`}>
              {ongoingCount}
            </span>
          </button>

          {/* Tab 3: Closed Callouts */}
          <button
            type="button"
            onClick={() => setActiveTab('closed')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'closed'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Closed Callouts
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
              activeTab === 'closed' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300'
            }`}>
              {closedCount}
            </span>
          </button>
        </div>

        {/* Tab Description / Scope */}
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden md:inline-block">
          {activeTab === 'all' && `Displaying all ${selectedYear} reactive records`}
          {activeTab === 'active' && 'Awaiting site attendance from specialist contractors'}
          {activeTab === 'ongoing' && 'Attended defects awaiting spare parts or follow-up visits'}
          {activeTab === 'closed' && 'Signed-off and returned to full operational service'}
        </span>
      </div>

      {/* Month Filter Active Banner */}
      {selectedMonth !== null && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 animate-fadeIn shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold">
                Filtered by Month: {MONTH_NAMES[selectedMonth]} {selectedYear}
              </span>
              <span className="text-blue-700 dark:text-blue-300 ml-2 font-mono">
                ({filteredCallouts.length} records matching)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedMonth(null)}
            className="px-3 py-1 text-xs font-bold text-blue-800 dark:text-blue-200 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 rounded-lg hover:bg-blue-100 dark:hover:bg-slate-700 transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
          >
            <X className="w-3.5 h-3.5 text-blue-600" />
            Show All Months
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab === 'all' ? 'all' : activeTab} callouts by asset code, contractor, defect, or engineer...`}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Building Filter */}
          <select
            id="callout-building-filter"
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          >
            <option value="all">All Buildings</option>
            <option value="UNASSIGNED">Unassigned Assets</option>
            {availableBuildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          >
            <option value="all">All Priorities</option>
            <option value="Emergency">Emergency</option>
            <option value="Urgent">Urgent</option>
            <option value="Routine">Routine</option>
          </select>

          {/* Contractor / Team Filter */}
          <select
            value={selectedContractor}
            onChange={(e) => setSelectedContractor(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-medium focus:ring-2 focus:ring-blue-500 focus:outline-hidden max-w-[180px]"
          >
            <option value="all">All Assignees</option>
            <option value={IN_HOUSE_CONTRACTOR_ID}>{IN_HOUSE_CONTRACTOR_NAME}</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName}
              </option>
            ))}
          </select>

          {(searchQuery || selectedBuilding !== 'all' || selectedPriority !== 'all' || selectedContractor !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedBuilding('all');
                setSelectedPriority('all');
                setSelectedContractor('all');
              }}
              className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline px-2 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Callout Log Section Header & Format Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <span>Callout Log Register</span>
            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {filteredCallouts.length} {filteredCallouts.length === 1 ? 'record' : 'records'}
            </span>
          </h2>
          {selectedMonth !== null && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-1 rounded-lg">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              <span>Filtered to {MONTH_NAMES[selectedMonth]} {selectedYear}</span>
              <button
                type="button"
                onClick={() => setSelectedMonth(null)}
                className="ml-1 text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-200 cursor-pointer"
                title="Clear month filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* View Switcher: Table vs Cards */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewFormat('table')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewFormat === 'table'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Show structured data table"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewFormat('cards')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewFormat === 'cards'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="Show detailed cards"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Callout List */}
      {filteredCallouts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
            {activeTab === 'active' ? (
              <PhoneCall className="w-6 h-6 text-blue-500" />
            ) : activeTab === 'ongoing' ? (
              <AlertTriangle className="w-6 h-6 text-amber-500" />
            ) : activeTab === 'closed' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            ) : (
              <Layers className="w-6 h-6 text-slate-400" />
            )}
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            No {activeTab === 'all' ? '' : activeTab} callouts found
            {selectedMonth !== null ? ` for ${MONTH_NAMES[selectedMonth]} ${selectedYear}` : ''}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {searchQuery || selectedBuilding !== 'all' || selectedPriority !== 'all' || selectedMonth !== null
              ? 'Try adjusting your search criteria, clearing the month filter, or resetting filters.'
              : 'No callouts recorded in this category yet.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {selectedMonth !== null && (
              <button
                type="button"
                onClick={() => setSelectedMonth(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
              >
                Clear Month Filter
              </button>
            )}
            {callouts.length < 75 && onResetSampleCallouts && (
              <button
                type="button"
                onClick={onResetSampleCallouts}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-4 h-4" />
                Restore 75 Sample Callouts
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewCallout}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Log New Callout
            </button>
          </div>
        </div>
      ) : viewFormat === 'table' ? (
        /* Underlying Callout Log Table */
        <div className="overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3.5">Ref / Dispatched</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3.5">Asset Code & Description</th>
                  <th className="py-3 px-3">Building & Location</th>
                  <th className="py-3 px-3.5">Contractor / Team</th>
                  <th className="py-3 px-3.5">Defect Summary</th>
                  <th className="py-3 px-3">Status Notes / Progress</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCallouts.map((callout) => {
                  const calloutDate = new Date(callout.calloutDateTime);
                  const linkedAsset = findLinkedAssetForCallout(callout);
                  return (
                    <tr
                      key={callout.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors group ${
                        callout.status === 'ongoing'
                          ? 'bg-amber-50/20 dark:bg-amber-950/20'
                          : callout.status === 'active'
                          ? 'bg-blue-50/15 dark:bg-blue-950/20'
                          : ''
                      }`}
                    >
                      {/* Ref & Date */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (linkedAsset && onOpenAssetMaintenanceLog) {
                              onOpenAssetMaintenanceLog(linkedAsset, callout);
                            } else {
                              onOpenDetailModal(callout);
                            }
                          }}
                          className="font-mono font-bold text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-1 cursor-pointer text-left"
                          title={
                            linkedAsset
                              ? 'Open asset Maintenance History & Completion Log for this callout'
                              : 'View Full Callout Slip'
                          }
                        >
                          <span>{callout.referenceNumber}</span>
                          {linkedAsset && <History className="w-3 h-3 opacity-65 shrink-0" />}
                        </button>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {calloutDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} {calloutDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                          callout.status === 'active'
                            ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            : callout.status === 'ongoing'
                            ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            callout.status === 'active' ? 'bg-blue-600' : callout.status === 'ongoing' ? 'bg-amber-500' : 'bg-emerald-600'
                          }`}></span>
                          {callout.status === 'active' ? 'Active' : callout.status === 'ongoing' ? 'Ongoing' : 'Closed'}
                        </span>
                      </td>

                      {/* Priority */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                          callout.priority === 'Emergency'
                            ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'
                            : callout.priority === 'Urgent'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}>
                          {callout.priority}
                        </span>
                      </td>

                      {/* Asset Code & Description */}
                      <td className="py-3 px-3.5 max-w-[220px]">
                        {linkedAsset && onOpenAssetCard ? (
                          <button
                            type="button"
                            onClick={() => onOpenAssetCard(linkedAsset)}
                            className="group/asset text-left w-full cursor-pointer rounded-md -m-1 p-1 hover:bg-blue-50/80 dark:hover:bg-blue-950/40 transition-colors"
                            title={`Open Asset Card for ${linkedAsset.assetCode} (${linkedAsset.assetDescription})`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-blue-800 dark:text-blue-300 group-hover/asset:underline truncate">
                                {linkedAsset.assetCode || callout.assetCode}
                              </span>
                              <ExternalLink className="w-3 h-3 text-blue-600 dark:text-blue-400 opacity-70 group-hover/asset:opacity-100 shrink-0" />
                            </div>
                            <span
                              className="text-[11px] text-slate-600 dark:text-slate-300 group-hover/asset:text-slate-900 dark:group-hover/asset:text-white block truncate"
                              title={linkedAsset.assetDescription || callout.assetDescription}
                            >
                              {linkedAsset.assetDescription || callout.assetDescription}
                            </span>
                          </button>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-900 dark:text-white truncate">
                                {callout.assetCode}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate" title={callout.assetDescription}>
                              {callout.assetDescription}
                            </span>
                          </>
                        )}
                      </td>

                      {/* Building & Location */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-slate-800 dark:text-slate-200 font-semibold block">
                          {callout.building}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[130px]" title={callout.location}>
                          {callout.location || '—'}
                        </span>
                      </td>

                      {/* Contractor / In-House Team & Trade */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {isInHouseCallout(callout) ? (
                          <>
                            <span
                              className="text-teal-700 dark:text-teal-300 font-bold block truncate max-w-[180px]"
                              title={callout.contractorName}
                            >
                              {callout.contractorName}
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate max-w-[180px]">
                              {callout.assignedEngineerName
                                ? `Eng: ${callout.assignedEngineerName}`
                                : callout.tradeCategory || 'Internal Estates Team'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-900 dark:text-white font-semibold block truncate max-w-[170px]" title={callout.contractorName}>
                              {callout.contractorName}
                            </span>
                            {callout.tradeCategory && (
                              <span className="text-[10px] text-slate-500 font-mono">
                                {callout.tradeCategory}
                              </span>
                            )}
                          </>
                        )}
                      </td>

                      {/* Defect Description */}
                      <td className="py-3 px-3.5 max-w-[240px]">
                        <p className="text-[11px] text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed" title={callout.defectDescription}>
                          {callout.defectDescription}
                        </p>
                      </td>

                      {/* Progress / Mitigations */}
                      <td className="py-3 px-3 max-w-[200px]">
                        {callout.status === 'ongoing' ? (
                          <div className="space-y-0.5">
                            {callout.partsRequired && (
                              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold block truncate" title={callout.partsRequired}>
                                Parts: {callout.partsRequired}
                              </span>
                            )}
                            {callout.nextScheduledVisit && (
                              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium block">
                                Return: {new Date(callout.nextScheduledVisit).toLocaleDateString('en-GB')}
                              </span>
                            )}
                          </div>
                        ) : callout.status === 'closed' ? (
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium block truncate" title={callout.resolutionNotes || 'Signed off'}>
                            {callout.resolutionNotes || 'Resolved & tested'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">
                            {callout.contractorAttended ? 'Engineer attended' : 'Awaiting attendance'}
                          </span>
                        )}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {linkedAsset && onOpenAssetMaintenanceLog && (
                            <button
                              type="button"
                              onClick={() => onOpenAssetMaintenanceLog(linkedAsset, callout)}
                              className="p-1.5 rounded-lg text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/50 transition cursor-pointer"
                              title="Open Asset Maintenance History & Completion Log"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDetailModal(callout)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            title="View Full Callout Slip"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenUpdateModal(callout)}
                            className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition cursor-pointer"
                            title="Update Status / Attend / Close"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCalloutToDelete(callout)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                            title="Delete callout record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredCallouts.map((callout) => {
            const linkedAsset = findLinkedAssetForCallout(callout);
            return (
            <div
              key={callout.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 sm:p-5 transition hover:shadow-md ${
                callout.status === 'ongoing'
                  ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/15 dark:bg-amber-950/20'
                  : callout.status === 'active'
                  ? 'border-blue-200 dark:border-blue-900/60 bg-blue-50/10 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                {/* Left Section: Meta, Asset, Defect */}
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (linkedAsset && onOpenAssetMaintenanceLog) {
                          onOpenAssetMaintenanceLog(linkedAsset, callout);
                        } else {
                          onOpenDetailModal(callout);
                        }
                      }}
                      className="font-mono font-bold text-xs text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800 inline-flex items-center gap-1 transition cursor-pointer"
                      title={
                        linkedAsset
                          ? 'Open asset Maintenance History & Completion Log for this callout'
                          : 'View Full Callout Slip'
                      }
                    >
                      <span>{callout.referenceNumber}</span>
                      {linkedAsset && <History className="w-3 h-3 opacity-75" />}
                    </button>

                    {/* Status Badge */}
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded flex items-center gap-1 ${
                      callout.status === 'active'
                        ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                        : callout.status === 'ongoing'
                        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        callout.status === 'active' ? 'bg-blue-600' : callout.status === 'ongoing' ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}></span>
                      {callout.status === 'active' ? 'Active' : callout.status === 'ongoing' ? 'Ongoing' : 'Closed'}
                    </span>

                    {/* Priority Badge */}
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                      callout.priority === 'Emergency'
                        ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'
                        : callout.priority === 'Urgent'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}>
                      {callout.priority}
                    </span>

                    <span className="text-[11px] text-slate-400">
                      Dispatched {new Date(callout.calloutDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      • Logged by: <strong className="text-slate-600 dark:text-slate-300">{callout.loggedBy}</strong>
                    </span>
                  </div>

                  {/* Asset Info & Defect */}
                  <div>
                    {linkedAsset && onOpenAssetCard ? (
                      <button
                        type="button"
                        onClick={() => onOpenAssetCard(linkedAsset)}
                        className="group/asset flex items-center gap-2 text-left cursor-pointer rounded-md -ml-1 px-1 py-0.5 hover:bg-blue-50/80 dark:hover:bg-blue-950/40 transition-colors"
                        title={`Open Asset Card for ${linkedAsset.assetCode}`}
                      >
                        <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400 group-hover/asset:underline">
                          {linkedAsset.assetCode || callout.assetCode}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover/asset:text-blue-800 dark:group-hover/asset:text-blue-300 transition-colors">
                          {linkedAsset.assetDescription || callout.assetDescription}
                        </h3>
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 opacity-70 group-hover/asset:opacity-100 shrink-0" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-400">
                          {callout.assetCode}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {callout.assetDescription}
                        </h3>
                      </div>
                    )}
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {callout.building}
                      </span>
                      {callout.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {callout.location}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Defect Description Box */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                    <span className="font-bold text-red-600 dark:text-red-400 mr-1.5 uppercase text-[10px] tracking-wider">
                      Defect:
                    </span>
                    {callout.defectDescription}
                  </div>

                  {/* Ongoing Issues Specific Details Box */}
                  {callout.status === 'ongoing' && (
                    <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Ongoing Engineering Investigation / Parts Pending</span>
                      </div>
                      {callout.unresolvedReason && (
                        <p className="text-slate-800 dark:text-slate-200">
                          <strong>Pending Reason:</strong> {callout.unresolvedReason}
                        </p>
                      )}
                      {callout.partsRequired && (
                        <p className="text-amber-950 dark:text-amber-300 flex items-center gap-1">
                          <Package className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span><strong>Parts Ordered:</strong> {callout.partsRequired}</span>
                        </p>
                      )}
                      {callout.temporaryMitigations && (
                        <p className="text-slate-600 dark:text-slate-400">
                          <strong>Mitigation in place:</strong> {callout.temporaryMitigations}
                        </p>
                      )}
                      {callout.nextScheduledVisit && (
                        <p className="text-blue-700 dark:text-blue-300 font-semibold flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-blue-500" />
                          <span>Next Return Attendance: {new Date(callout.nextScheduledVisit).toLocaleDateString('en-GB')}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Closed Resolution Details Box */}
                  {callout.status === 'closed' && (
                    <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-300">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Resolved & Returned to Service
                        </span>
                        <span>
                          {callout.resolvedDateTime ? new Date(callout.resolvedDateTime).toLocaleString('en-GB') : ''}
                        </span>
                      </div>
                      {callout.resolutionNotes && (
                        <p className="text-[11px] text-slate-700 dark:text-slate-300">
                          {callout.resolutionNotes}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-500">
                        Sign-off: <strong>{callout.signedOffBy || 'Estates Staff'}</strong>
                      </p>
                    </div>
                  )}
                </div>

                {/* Right Section: Contractor Details & Action Buttons */}
                <div className="lg:w-72 shrink-0 bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between space-y-3">
                  <div>
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider block mb-1 ${
                        isInHouseCallout(callout)
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isInHouseCallout(callout) ? 'In-House Engineer Team' : 'Assigned Contractor'}
                    </span>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {callout.contractorName}
                    </h4>
                    {isInHouseCallout(callout) ? (
                      callout.assignedEngineerName && (
                        <p className="text-xs font-semibold text-teal-700 dark:text-teal-300 mt-0.5">
                          Assigned: {callout.assignedEngineerName}
                        </p>
                      )
                    ) : (
                      callout.contractorPhone && (
                        <p className="text-xs font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                          Tel: {callout.contractorPhone}
                        </p>
                      )
                    )}
                    {callout.tradeCategory && (
                      <span className="inline-block mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-600">
                        {callout.tradeCategory}
                      </span>
                    )}

                    {/* Attendance status badge */}
                    <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5 text-xs">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {callout.contractorAttended ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Attended: {callout.attendingEngineerName || 'Engineer'}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            Awaiting Site Attendance
                          </span>
                        )}
                      </div>
                      {callout.attendedDateTime && (
                        <span className="text-[10px] text-slate-400 block pl-5">
                          {new Date(callout.attendedDateTime).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => onOpenUpdateModal(callout)}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs ${
                        callout.status === 'active'
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : callout.status === 'ongoing'
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {callout.status === 'active'
                        ? 'Record Attendance & Notes'
                        : callout.status === 'ongoing'
                        ? 'Update / Mark Resolved'
                        : 'Edit Sign-Off'}
                    </button>

                    <div className="flex items-center gap-1.5">
                      {linkedAsset && onOpenAssetMaintenanceLog && (
                        <button
                          type="button"
                          onClick={() => onOpenAssetMaintenanceLog(linkedAsset, callout)}
                          className="flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold text-orange-800 dark:text-orange-200 bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/60 transition flex items-center justify-center gap-1 cursor-pointer"
                          title="Open Asset Maintenance History & Completion Log"
                        >
                          <History className="w-3.5 h-3.5" />
                          Asset Log
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenDetailModal(callout)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Full Slip
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalloutToDelete(callout)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                        title="Delete callout record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Visual Feature: Annual Monthly Callout Distribution Stacked Bar Chart (Monthly Callout Trends) */}
      <MonthlyCalloutChart
        callouts={callouts}
        selectedYear={selectedYear}
        onSelectYear={(year) => {
          setSelectedYear(year);
          setSelectedMonth(null);
        }}
        selectedMonth={selectedMonth}
        onSelectMonth={(month) => setSelectedMonth(month)}
      />

      {/* Callout Deletion Confirmation Modal */}
      {calloutToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn overscroll-contain"
          onClick={() => setCalloutToDelete(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border-2 border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-red-700 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-white" />
                <h3 className="text-sm font-black uppercase tracking-wider">Delete Callout Record</h3>
              </div>
              <button
                type="button"
                onClick={() => setCalloutToDelete(null)}
                className="text-red-100 hover:text-white p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-700 dark:text-slate-300 font-bold leading-relaxed">
                Are you sure you want to permanently delete this contractor callout record?
              </p>

              <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 text-xs space-y-1.5 font-semibold">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">Reference:</span>
                  <span className="font-mono text-blue-900 dark:text-blue-400 font-black">{calloutToDelete.referenceNumber}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">Asset:</span>
                  <span className="text-slate-900 dark:text-slate-100 text-right">{calloutToDelete.assetCode} — {calloutToDelete.assetDescription}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 uppercase text-[10px]">
                    {isInHouseCallout(calloutToDelete) ? 'Assigned Team:' : 'Contractor:'}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {calloutToDelete.contractorName}
                    {calloutToDelete.assignedEngineerName ? ` (${calloutToDelete.assignedEngineerName})` : ''}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCalloutToDelete(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-callout-delete"
                  onClick={() => {
                    onDeleteCallout(calloutToDelete.id);
                    setCalloutToDelete(null);
                  }}
                  className="px-4 py-2 text-xs font-black text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 uppercase tracking-wider cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Record</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reporter Photo Lightbox */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Reporter Fault Photo
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhotoUrl(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-950 flex items-center justify-center">
              <img
                src={previewPhotoUrl}
                alt="Fault submission photo"
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
