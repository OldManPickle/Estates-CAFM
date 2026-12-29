import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AssetItem,
  AssetPpmRegime,
  ChecklistTemplate,
  SFG20Tier,
  BSRIARisk,
  PPMFrequency,
  AssetStatus,
  MaintenanceLogEntry,
  ContractorSupplier,
  CalloutRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  STANDARD_ASSET_SYSTEMS,
  toNaturalLanguageSystem,
  getSystemCoverage,
  isUnassignedBuilding,
} from '../utils/assetSystems';
import {
  SFG20_CODES,
  getSFG20Meaning,
  getSFG20Code,
  inferSFG20Frequency,
} from '../utils/sfg20Codes';
import { ConfirmationDialog } from './ConfirmationDialog';
import { findMatchingContractor, doesAssetMatchContractor } from '../utils/storage';
import { getCalloutsForAsset } from '../utils/calloutAssetLink';
import { isInHouseCallout } from '../utils/calloutStorage';
import {
  buildSingleAssetAuditSummary,
  formatWorkDuration,
  getReactiveJobsForAsset,
} from '../utils/maintenanceAuditTrail';
import { AssetBreakdownAuditCard } from './shared/AssetBreakdownAuditCard';
import { SlideOverDrawer } from './shared/SlideOverDrawer';
import { AssetRegimesPanel } from './ppm/AssetRegimesPanel';
import {
  X,
  Calendar,
  Clock,
  ShieldAlert,
  User,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Wrench,
  Tag,
  AlertTriangle,
  Check,
  History,
  Plus,
  Trash2,
  ClipboardList,
  CalendarCheck2,
  AlertCircle,
  FileCheck2,
  QrCode,
  Copy,
  Building2,
  PhoneCall,
  Phone,
  Eye,
  Edit3,
  Package,
  ShieldCheck,
  Info,
  FileText,
} from 'lucide-react';

export type AssetEditTab = 'details' | 'ppm' | 'compliance' | 'cloc' | 'logs';

interface AssetEditWindowModalProps {
  asset: AssetItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedAsset: AssetItem) => void;
  onDelete?: (id: string) => void;
  availableBuildings?: string[];
  availableSystems?: string[];
  onOpenQRSticker?: (asset: AssetItem) => void;
  onOpenPassport?: (asset: AssetItem) => void;
  onCloneAsset?: (asset: AssetItem) => void;
  contractors?: ContractorSupplier[];
  existingAssets?: AssetItem[];
  callouts?: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  ppmRegimes?: AssetPpmRegime[];
  customChecklistTemplates?: ChecklistTemplate[];
  orgId?: string;
  onSaveRegime?: (regime: AssetPpmRegime) => Promise<void> | void;
  onDeleteRegime?: (regimeId: string) => Promise<void> | void;
  initialTab?: AssetEditTab;
  highlightedCalloutId?: string | null;
  highlightedReactiveJobId?: string | null;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenUpdateCallout?: (callout: CalloutRecord) => void;
  onLogNewCallout?: (asset: AssetItem) => void;
}

const DEFAULT_EMPTY_ASSET: AssetItem = {
  id: '',
  assetCode: '',
  assetDescription: '',
  building: '',
  location: '',
  assetSystem: 'General Estate Equipment',
  assetStatus: 'Active',
  assetGroup: 'Physical Asset',
  isVirtualParent: false,
  assetQuantity: 1,
  sfg20Tier: 'Discretionary',
  bsriaRisk: 'Medium',
  ppmFrequency: 'Quarterly',
  assignedTo: 'In-House Maintenance',
  permitRequired: 'None',
  estimatedHours: 1,
};

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 dark:focus:ring-blue-400/20 outline-none transition-colors cursor-pointer';

const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 dark:text-slate-300';

export const AssetEditWindowModal: React.FC<AssetEditWindowModalProps> = ({
  asset,
  isOpen,
  onClose,
  onSave,
  onDelete,
  availableBuildings = [],
  availableSystems = [],
  onOpenQRSticker,
  onOpenPassport,
  onCloneAsset,
  contractors = [],
  existingAssets = [],
  callouts = [],
  reactiveJobs = [],
  ppmRegimes = [],
  customChecklistTemplates = [],
  orgId = 'goodenough',
  onSaveRegime,
  onDeleteRegime,
  initialTab = 'details',
  highlightedCalloutId = null,
  highlightedReactiveJobId = null,
  onOpenCalloutDetail,
  onOpenUpdateCallout,
  onLogNewCallout,
}) => {
  const [formData, setFormData] = useState<AssetItem>(() =>
    asset ? { ...asset } : { ...DEFAULT_EMPTY_ASSET }
  );
  const [activeTab, setActiveTab] = useState<AssetEditTab>(initialTab);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'callouts' | 'reactives' | 'ppm'>('all');
  const [isMaximized, setIsMaximized] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [isCustomBuilding, setIsCustomBuilding] = useState<boolean>(false);
  const [isCustomSystem, setIsCustomSystem] = useState<boolean>(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);
  const highlightedCalloutRef = useRef<HTMLDivElement | null>(null);

  // New Maintenance Log Entry Draft State
  const [newLogDate, setNewLogDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [newLogNotes, setNewLogNotes] = useState<string>('');
  const [newLogPerformedBy, setNewLogPerformedBy] = useState<string>('');
  const [newLogWO, setNewLogWO] = useState<string>('');
  const [newLogCondition, setNewLogCondition] = useState<string>('Satisfactory / Pass');
  const [syncLastCompletedDate, setSyncLastCompletedDate] = useState<boolean>(true);
  const [logValidationErr, setLogValidationErr] = useState<string>('');

  useEffect(() => {
    if (asset) {
      setFormData({
        ...asset,
        assetSystem: toNaturalLanguageSystem(asset.assetSystem),
      });
      setActiveTab(initialTab || 'details');
      setHistoryFilter('all');
      setSaveSuccess(false);
      setShowDeleteConfirm(false);
      setDeletingLogId(null);
      setIsCustomBuilding(false);
      setIsCustomSystem(false);
      setNewLogDate(new Date().toISOString().split('T')[0]);
      setNewLogNotes('');
      setNewLogPerformedBy(asset.assignedTo || '');
      setNewLogWO('');
      setNewLogCondition('Satisfactory / Pass');
      setSyncLastCompletedDate(true);
      setLogValidationErr('');
    }
  }, [asset, initialTab]);

  useEffect(() => {
    if (
      isOpen &&
      activeTab === 'logs' &&
      (highlightedCalloutId || highlightedReactiveJobId) &&
      highlightedCalloutRef.current
    ) {
      const timer = setTimeout(() => {
        highlightedCalloutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeTab, highlightedCalloutId, highlightedReactiveJobId]);

  const handleChange = (field: keyof AssetItem, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Quick Date Helpers for operational efficiency
  const setQuickDate = (monthsToAdd: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsToAdd);
    const dateStr = d.toISOString().split('T')[0];
    handleChange('nextDueDate', dateStr);
  };

  const handleSetToday = () => {
    const today = new Date().toISOString().split('T')[0];
    handleChange('nextDueDate', today);
  };

  // Add a new Maintenance Log Entry to the asset
  const handleAddLogEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogNotes.trim()) {
      setLogValidationErr('Please enter maintenance notes or description of work performed.');
      return;
    }
    if (!newLogDate) {
      setLogValidationErr('Please select a completion date.');
      return;
    }

    setLogValidationErr('');

    const newEntry: MaintenanceLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      completedDate: newLogDate,
      notes: newLogNotes.trim(),
      performedBy: newLogPerformedBy.trim() || formData.assignedTo || 'In-House Estates',
      workOrderNumber: newLogWO.trim() || undefined,
      conditionFound: newLogCondition || 'Satisfactory / Pass',
      createdAt: new Date().toISOString(),
    };

    const currentLogs = formData.maintenanceLogs || [];
    const updatedLogs = [newEntry, ...currentLogs];

    setFormData((prev) => ({
      ...prev,
      maintenanceLogs: updatedLogs,
      ...(syncLastCompletedDate ? { lastCompletedDate: newLogDate } : {}),
    }));

    // Reset draft fields
    setNewLogNotes('');
    setNewLogWO('');
  };

  // Remove a maintenance log entry
  const handleDeleteLogEntry = (logId: string) => {
    setFormData((prev) => ({
      ...prev,
      maintenanceLogs: (prev.maintenanceLogs || []).filter((l) => l.id !== logId),
    }));
    setDeletingLogId(null);
  };

  // Sync an existing log date to the asset's Last Completed Date
  const handleSyncExistingLogDate = (dateStr: string) => {
    handleChange('lastCompletedDate', dateStr);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIsConfirmModalOpen(true);
  };

  const executeCommitSave = () => {
    setIsConfirmModalOpen(false);
    onSave({
      ...formData,
      assetSystem: toNaturalLanguageSystem(formData.assetSystem),
      updatedAt: new Date().toISOString(),
    });
    setSaveSuccess(true);
    setTimeout(() => {
      onClose();
    }, 400);
  };

  const handleExecuteDelete = () => {
    if (onDelete) {
      onDelete(formData.id);
      onClose();
    }
  };

  const buildingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const b of availableBuildings) {
      if (b && !isUnassignedBuilding(b)) set.add(b.trim());
    }
    for (const a of existingAssets) {
      if (a.building && !isUnassignedBuilding(a.building)) set.add(a.building.trim());
    }
    if (formData.building && !isUnassignedBuilding(formData.building)) {
      set.add(formData.building.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [availableBuildings, existingAssets, formData.building]);

  // Auto-populate locations based on selected building
  const availableLocationsForBuilding = useMemo(() => {
    if (!existingAssets || existingAssets.length === 0) return [];
    const activeBldg = (formData.building || '').trim().toLowerCase();
    const set = new Set<string>();
    existingAssets.forEach((a) => {
      const aBldg = (a.building || '').trim().toLowerCase();
      if ((!activeBldg || aBldg === activeBldg) && a.location && a.location.trim()) {
        const loc = a.location.trim();
        if (loc.toLowerCase() !== 'estate overheads' && loc.toLowerCase() !== 'estate overhead') {
          set.add(loc);
        }
      }
    });
    return Array.from(set).sort();
  }, [existingAssets, formData.building]);

  // Combined Natural Language System Presets
  const systemOptions = Array.from(
    new Set(
      [
        ...STANDARD_ASSET_SYSTEMS,
        ...availableSystems.map(toNaturalLanguageSystem),
        toNaturalLanguageSystem(formData.assetSystem),
      ].filter(Boolean)
    )
  ).sort();

  const assetCallouts = useMemo(() => {
    return getCalloutsForAsset(
      { id: formData.id, assetCode: formData.assetCode },
      callouts,
      existingAssets
    );
  }, [callouts, formData.id, formData.assetCode, existingAssets]);

  const assetReactiveJobs = useMemo(
    () =>
      getReactiveJobsForAsset(
        { id: formData.id, assetCode: formData.assetCode },
        reactiveJobs,
        callouts
      ),
    [formData.id, formData.assetCode, reactiveJobs, callouts]
  );

  const assetAuditSummary = useMemo(
    () =>
      buildSingleAssetAuditSummary({
        asset: formData,
        callouts,
        reactiveJobs,
        timeWindow: 'all',
      }),
    [formData, callouts, reactiveJobs]
  );

  const openCalloutsCount = useMemo(
    () => assetCallouts.filter((c) => c.status === 'active' || c.status === 'ongoing').length,
    [assetCallouts]
  );

  const openReactivesCount = useMemo(
    () => assetReactiveJobs.filter((j) => j.status !== 'completed').length,
    [assetReactiveJobs]
  );

  const openFaultsCount = openCalloutsCount + openReactivesCount;
  const logCount = formData.maintenanceLogs?.length || 0;
  const totalAuditCount = logCount + assetCallouts.length + assetReactiveJobs.length;

  const unifiedAuditTimeline = useMemo(() => {
    type AuditTimelineItem =
      | { kind: 'ppm'; sortTime: number; log: MaintenanceLogEntry; index: number }
      | { kind: 'callout'; sortTime: number; callout: CalloutRecord }
      | { kind: 'reactive'; sortTime: number; job: ReactiveBreakdownJob };

    const items: AuditTimelineItem[] = [];

    if (historyFilter === 'all' || historyFilter === 'ppm') {
      (formData.maintenanceLogs || []).forEach((log, index) => {
        const ts = new Date(log.completedDate || log.createdAt || 0).getTime();
        items.push({
          kind: 'ppm',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          log,
          index,
        });
      });
    }

    if (historyFilter === 'all' || historyFilter === 'callouts') {
      assetCallouts.forEach((callout) => {
        const ts = new Date(
          callout.calloutDateTime || callout.updatedAt || callout.createdAt || 0
        ).getTime();
        items.push({
          kind: 'callout',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          callout,
        });
      });
    }

    if (historyFilter === 'all' || historyFilter === 'reactives') {
      assetReactiveJobs.forEach((job) => {
        const ts = new Date(job.createdAt || job.updatedAt || 0).getTime();
        items.push({
          kind: 'reactive',
          sortTime: Number.isNaN(ts) ? 0 : ts,
          job,
        });
      });
    }

    return items.sort((a, b) => b.sortTime - a.sortTime);
  }, [formData.maintenanceLogs, assetCallouts, assetReactiveJobs, historyFilter]);

  const todayStr = new Date().toISOString().split('T')[0];
  const in30DaysStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const isAssetOverdue = Boolean(formData.nextDueDate && formData.nextDueDate < todayStr);
  const isAssetDueSoon = Boolean(
    formData.nextDueDate && formData.nextDueDate >= todayStr && formData.nextDueDate <= in30DaysStr
  );

  if (!isOpen || !asset) return null;

  const tabs: { id: AssetEditTab; label: string; icon: React.ReactNode; badge?: number; alertDot?: boolean }[] = [
    { id: 'details', label: 'Details', icon: <Tag className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'ppm', label: 'PPM Schedule', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'compliance', label: 'Compliance', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'cloc', label: 'Ownership & Permits', icon: <User className="w-3.5 h-3.5 shrink-0" /> },
    {
      id: 'logs',
      label: 'Breakdowns & Audit',
      icon: <History className="w-3.5 h-3.5 shrink-0" />,
      badge: totalAuditCount > 0 ? totalAuditCount : undefined,
      alertDot: openFaultsCount > 0,
    },
  ];

  const handleExportPdf = async () => {
    const { generateSingleAssetPdf } = await import('../utils/pdfGenerator');
    generateSingleAssetPdf(formData);
  };

  return (
    <>
      <SlideOverDrawer
        size="3xl"
        isMaximized={isMaximized}
        closeOnEscape={!isConfirmModalOpen}
        ariaLabel={`Edit Asset ${formData.assetCode || ''}`}
        onClose={onClose}
      >
        {/* Unified Black Window Header */}
        <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-blue-600/20 border-blue-500/40 text-blue-300 mt-0.5">
                <Wrench className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                {/* Quiet metadata kicker */}
                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-400">
                  <span className="font-semibold text-blue-300">
                    {formData.assetCode || 'NEW ASSET'}
                  </span>
                  {formData.building && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300 truncate max-w-[200px]">
                        {formData.building}
                      </span>
                    </>
                  )}
                  <span className="text-slate-600">·</span>
                  <span>{formData.sfg20Tier}</span>
                  {formData.isVirtualParent && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-purple-300">Virtual Parent</span>
                    </>
                  )}
                </div>

                {/* Primary Asset Title + Inline Schedule Status */}
                <div className="flex items-start flex-wrap gap-2">
                  <h2 className="text-base font-bold tracking-tight text-white leading-snug break-words">
                    {formData.assetDescription || 'Unnamed Asset'}
                  </h2>
                  {isAssetOverdue && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 shrink-0 mt-0.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Overdue PPM
                    </span>
                  )}
                  {isAssetDueSoon && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 shrink-0 mt-0.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      Due within 30 days
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Header Utility Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenPassport && (
                <button
                  type="button"
                  onClick={() => onOpenPassport(formData)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
                  title="Open full Asset Compliance Passport"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-300" />
                  <span className="hidden sm:inline">Passport</span>
                </button>
              )}
              <button
                type="button"
                id="btn-export-single-asset-pdf"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer"
                title="Export Asset Compliance Passport & Audit PDF"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-slate-300" />
                <span className="hidden sm:inline">Export PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized(!isMaximized)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close panel"
                aria-label="Close panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Clean Underline Tab Navigation */}
        <nav
          aria-label="Asset sections"
          className="shrink-0 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 overflow-x-auto no-scrollbar"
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
                      title={`${openCalloutsCount} active or ongoing callout${openCalloutsCount === 1 ? '' : 's'}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Form Container: Scrollable Content + Sticky Footer */}
        <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-6 text-slate-700 dark:text-slate-300">
            {/* TAB 1: ASSET DETAILS & CAFM */}
            {activeTab === 'details' && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Asset Identification &amp; Classification
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Core equipment tag, location hierarchy, and discipline mapping.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Asset Code */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>
                      Asset Code / Tag <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.assetCode}
                      onChange={(e) => handleChange('assetCode', e.target.value)}
                      required
                      className={`${INPUT_CLASS} font-mono font-semibold uppercase`}
                      placeholder="e.g. AHU-01"
                    />
                  </div>

                  {/* Asset Status */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>
                      Asset Status <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={formData.assetStatus}
                      onChange={(e) => handleChange('assetStatus', e.target.value as AssetStatus)}
                      className={SELECT_CLASS}
                    >
                      <option value="Active">Active</option>
                      <option value="Under Repair">Under Repair</option>
                      <option value="Decommissioned">Decommissioned</option>
                      <option value="Redundant">Redundant</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  {/* Description - Full Width */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className={LABEL_CLASS}>
                      Asset Description <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.assetDescription}
                      onChange={(e) => handleChange('assetDescription', e.target.value)}
                      required
                      className={INPUT_CLASS}
                      placeholder="e.g. Main Building Air Handling Unit 1 Supply & Extract"
                    />
                  </div>

                  {/* Building / Premise */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>
                        Building / Premise <span className="text-rose-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCustomBuilding(!isCustomBuilding)}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                      >
                        {isCustomBuilding ? 'Choose from list' : '+ Custom'}
                      </button>
                    </div>

                    {isCustomBuilding ? (
                      <input
                        type="text"
                        value={formData.building}
                        onChange={(e) => handleChange('building', e.target.value)}
                        required
                        className={INPUT_CLASS}
                        placeholder="e.g. New Residential Block"
                        autoFocus
                      />
                    ) : (
                      <select
                        id="asset-building-select"
                        value={
                          !formData.building || formData.building.trim().toLowerCase() === 'unassigned'
                            ? 'Unassigned'
                            : formData.building
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setIsCustomBuilding(true);
                          } else {
                            handleChange('building', e.target.value);
                          }
                        }}
                        required
                        className={SELECT_CLASS}
                      >
                        <option value="Unassigned">Unassigned (Awaiting allocation)</option>
                        {buildingOptions.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                        <option value="__custom__">+ Enter custom premise...</option>
                      </select>
                    )}
                  </div>

                  {/* Location / Room / Area */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>
                        Location / Room / Area <span className="text-rose-600">*</span>
                      </label>
                      {availableLocationsForBuilding.length > 0 && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                          {availableLocationsForBuilding.length} in premise
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      list="locations-datalist-edit-asset"
                      value={formData.location}
                      onChange={(e) => handleChange('location', e.target.value)}
                      required
                      className={INPUT_CLASS}
                      placeholder="e.g. Roof Plant Room"
                    />
                    <datalist id="locations-datalist-edit-asset">
                      {availableLocationsForBuilding.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>

                  {/* Asset System / Discipline */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>
                        Asset System / Discipline <span className="text-rose-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsCustomSystem(!isCustomSystem)}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                      >
                        {isCustomSystem ? 'Choose from list' : '+ Custom discipline'}
                      </button>
                    </div>

                    {isCustomSystem ? (
                      <input
                        type="text"
                        value={formData.assetSystem}
                        onChange={(e) => handleChange('assetSystem', e.target.value)}
                        onBlur={(e) =>
                          handleChange('assetSystem', toNaturalLanguageSystem(e.target.value))
                        }
                        required
                        className={INPUT_CLASS}
                        placeholder="e.g. Renewables & Solar PV"
                        autoFocus
                      />
                    ) : (
                      <select
                        id="asset-system-select"
                        value={formData.assetSystem}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setIsCustomSystem(true);
                          } else {
                            handleChange('assetSystem', toNaturalLanguageSystem(e.target.value));
                          }
                        }}
                        required
                        className={SELECT_CLASS}
                      >
                        <option value="" disabled>
                          Select an Asset System / Discipline
                        </option>
                        {systemOptions.map((s) => (
                          <option key={s} value={s} title={`Covers: ${getSystemCoverage(s)}`}>
                            {s}
                          </option>
                        ))}
                        <option value="__custom__">+ Enter custom discipline...</option>
                      </select>
                    )}

                    {formData.assetSystem && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
                        <span className="font-medium text-slate-700 dark:text-slate-300">Covers:</span>{' '}
                        {getSystemCoverage(formData.assetSystem)}
                      </p>
                    )}
                  </div>

                  {/* Asset Group / Hierarchy Tag */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Asset Group / Hierarchy Tag</label>
                    <input
                      type="text"
                      value={formData.assetGroup || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        handleChange('assetGroup', val);
                        if (
                          val.toLowerCase().includes('parent') ||
                          val.toLowerCase().includes('group') ||
                          val.toLowerCase().includes('header')
                        ) {
                          handleChange('isVirtualParent', true);
                        }
                      }}
                      className={INPUT_CLASS}
                      placeholder="e.g. Physical Asset, Parent Eyebolts"
                    />
                  </div>

                  {/* Asset Quantity */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Asset Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={formData.assetQuantity || 1}
                      onChange={(e) => handleChange('assetQuantity', parseInt(e.target.value) || 1)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                {/* Virtual Parent Toggle Row */}
                <label
                  htmlFor="isVirtualParent"
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                >
                  <input
                    type="checkbox"
                    id="isVirtualParent"
                    checked={formData.isVirtualParent}
                    onChange={(e) => handleChange('isVirtualParent', e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-900 text-purple-700 focus:ring-purple-600 cursor-pointer w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Virtual Parent Category
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Exclude this grouping header from physical equipment load counts and headcount totals.
                    </p>
                  </div>
                </label>

                {/* Lifecycle & Manufacturer Metadata (Powers Asset 360 Lifespan Bar) */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Lifecycle, Warranty &amp; OEM Details (Asset 360)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Optional installation, lifespan, warranty, and overhaul milestones surfaced in Asset 360.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Installed Date</label>
                      <input
                        type="date"
                        value={formData.installDate || ''}
                        onChange={(e) => handleChange('installDate', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Expected Life (Years)</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={formData.expectedLifeYears ?? ''}
                        onChange={(e) =>
                          handleChange(
                            'expectedLifeYears',
                            e.target.value ? Number(e.target.value) : undefined
                          )
                        }
                        placeholder="e.g. 15"
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Warranty Expiry</label>
                      <input
                        type="date"
                        value={formData.warrantyExpiry || ''}
                        onChange={(e) => handleChange('warrantyExpiry', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Mid-Life Overhaul</label>
                      <input
                        type="date"
                        value={formData.midLifeOverhaulDate || ''}
                        onChange={(e) => handleChange('midLifeOverhaulDate', e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Manufacturer / OEM</label>
                      <input
                        type="text"
                        value={formData.manufacturer || ''}
                        onChange={(e) => handleChange('manufacturer', e.target.value)}
                        placeholder="e.g. Hamworthy Heating"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className={LABEL_CLASS}>Model Number</label>
                      <input
                        type="text"
                        value={formData.modelNumber || ''}
                        onChange={(e) => handleChange('modelNumber', e.target.value)}
                        placeholder="e.g. Wessex ModuMax mk3"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PPM SCHEDULING */}
            {activeTab === 'ppm' && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Planned Preventative Maintenance (PPM) Schedule
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure service intervals, upcoming due dates, and estimated engineering hours.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* PPM Frequency */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>
                        PPM Frequency Interval <span className="text-rose-600">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        SFG20 Standard
                      </span>
                    </div>
                    <select
                      value={formData.ppmFrequency}
                      onChange={(e) => handleChange('ppmFrequency', e.target.value as PPMFrequency)}
                      className={SELECT_CLASS}
                    >
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Monthly">Monthly</option>
                      <option value="Bi-Monthly">Bi-Monthly (Every 2 Months)</option>
                      <option value="Quarterly">Quarterly (Every 3 Months)</option>
                      <option value="Semi-Annual">Semi-Annual (Every 6 Months)</option>
                      <option value="Annual">Annual (Every 12 Months)</option>
                      <option value="2-Year">2-Year Interval</option>
                      <option value="3-Year">3-Year Interval</option>
                      <option value="5-Year">5-Year Interval</option>
                      <option value="None">None (Reactive Only)</option>
                    </select>

                    {/* SFG20 Guideline Alignment */}
                    {(() => {
                      const sfgRec = inferSFG20Frequency(
                        formData.assetDescription,
                        formData.assetSystem,
                        formData.assetGroup,
                        formData.sfg20Code,
                        formData.sfg20Tier
                      );
                      const isMatches = formData.ppmFrequency === sfgRec;
                      return (
                        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            SFG20 guideline:{' '}
                            <strong className="font-semibold text-slate-800 dark:text-slate-200">
                              {sfgRec}
                            </strong>
                          </span>
                          {!isMatches ? (
                            <button
                              type="button"
                              onClick={() => handleChange('ppmFrequency', sfgRec)}
                              className="px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md transition-colors cursor-pointer shrink-0"
                            >
                              Apply
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                              <Check className="w-3.5 h-3.5" />
                              Aligned
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Next Due Date */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>
                        Next Due Date <span className="text-rose-600">*</span>
                      </label>
                      {isAssetOverdue && (
                        <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 shrink-0">
                          Overdue
                        </span>
                      )}
                      {isAssetDueSoon && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                          Due &le;30 days
                        </span>
                      )}
                    </div>
                    <input
                      type="date"
                      value={formData.nextDueDate || ''}
                      onChange={(e) => handleChange('nextDueDate', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums ${
                        isAssetOverdue
                          ? 'border-rose-400 dark:border-rose-600 bg-rose-50/40 dark:bg-rose-950/20'
                          : isAssetDueSoon
                          ? 'border-amber-400 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/20'
                          : ''
                      }`}
                    />
                  </div>

                  {/* Last Completed Date */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Last Completed Date</label>
                    <input
                      type="date"
                      value={formData.lastCompletedDate || ''}
                      onChange={(e) => handleChange('lastCompletedDate', e.target.value)}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>

                  {/* Estimated Labour Hours */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Estimated Labour Time (Hours)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={formData.estimatedHours || ''}
                      onChange={(e) =>
                        handleChange('estimatedHours', parseFloat(e.target.value) || undefined)
                      }
                      placeholder="e.g. 2.5"
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                {/* Quick Due Date Presets */}
                <div className="p-4 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Quick Due Date Presets
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sets the Next Due Date relative to today
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSetToday}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDate(1)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +1 Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDate(3)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +3 Months (Quarterly)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDate(6)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +6 Months (Semi-Annual)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickDate(12)}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      +1 Year (Annual)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChange('nextDueDate', '')}
                      className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/80 rounded-lg text-xs font-medium transition-colors cursor-pointer sm:ml-auto"
                      title="Clear the next service date to remove this asset from the active PPM schedule"
                    >
                      Clear Schedule
                    </button>
                  </div>
                </div>

                {formData.id && (
                  <div className="pt-2">
                    <AssetRegimesPanel
                      asset={formData}
                      regimes={ppmRegimes}
                      customChecklistTemplates={customChecklistTemplates}
                      contractors={contractors}
                      orgId={orgId}
                      canEdit={Boolean(onSaveRegime)}
                      onSaveRegime={onSaveRegime}
                      onDeleteRegime={onDeleteRegime}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SFG20 & BSRIA COMPLIANCE */}
            {activeTab === 'compliance' && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    SFG20 Compliance Tier &amp; BSRIA Risk Framework
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Define statutory obligations, maintenance standard schedules, and asset criticality.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* SFG20 Tier */}
                  <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
                    <div className="space-y-1.5">
                      <label className={LABEL_CLASS}>
                        SFG20 Compliance Tier <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={formData.sfg20Tier}
                        onChange={(e) => handleChange('sfg20Tier', e.target.value as SFG20Tier)}
                        className={SELECT_CLASS}
                      >
                        <option value="Statutory">Statutory — Legal Requirement (Red)</option>
                        <option value="Mandatory">Mandatory — Business Critical (Amber)</option>
                        <option value="Discretionary">Discretionary — Good Practice (Blue)</option>
                      </select>
                    </div>

                    {formData.sfg20Tier === 'Statutory' && (
                      <div className="flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200 bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
                        <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Statutory:</strong> Legally mandated inspection under UK Law
                          (LOLER, Gas Safety, BS 5839 Fire, ACOP L8 Legionella, BS 5266 Emergency
                          Lighting).
                        </span>
                      </div>
                    )}
                    {formData.sfg20Tier === 'Mandatory' && (
                      <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Mandatory:</strong> Critical to manufacturer warranty, business
                          continuity, and operational efficiency (AHU Filters, Chillers, Booster
                          Pumps).
                        </span>
                      </div>
                    )}
                    {formData.sfg20Tier === 'Discretionary' && (
                      <div className="flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200 bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-900/70 rounded-lg px-3 py-2.5 leading-relaxed">
                        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Discretionary:</strong> Good-practice preventative maintenance for
                          asset longevity, condition, and non-critical equipment.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* SFG20 Schedule Code & Discipline */}
                  <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
                    <div className="space-y-1.5">
                      <label className={LABEL_CLASS}>
                        SFG20 Schedule Code &amp; Discipline <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={formData.sfg20Code || getSFG20Code(formData.assetSystem)}
                        onChange={(e) => handleChange('sfg20Code', e.target.value)}
                        className={SELECT_CLASS}
                      >
                        {SFG20_CODES.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.code} — {item.meaning}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-3 flex-wrap text-xs pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                      <div className="min-w-0">
                        <span className="text-slate-500 dark:text-slate-400">Active schedule: </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {getSFG20Meaning(formData.sfg20Code || formData.assetSystem)}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/70 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800/80 rounded-md font-mono font-semibold text-xs shrink-0">
                        {formData.sfg20Code || getSFG20Code(formData.assetSystem)}
                      </span>
                    </div>
                  </div>

                  {/* BSRIA Criticality Risk Rating */}
                  <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className={LABEL_CLASS}>
                          BSRIA Criticality Risk Rating <span className="text-rose-600">*</span>
                        </label>
                        <select
                          value={formData.bsriaRisk}
                          onChange={(e) => {
                            const r = e.target.value as BSRIARisk;
                            const scores: Record<BSRIARisk, number> = {
                              Critical: 5,
                              High: 4,
                              Medium: 3,
                              Low: 1,
                            };
                            handleChange('bsriaRisk', r);
                            handleChange('bsriaScore', scores[r]);
                          }}
                          className={SELECT_CLASS}
                        >
                          <option value="Critical">Critical (Score 5 — Single point of failure)</option>
                          <option value="High">High (Score 4 — Significant operational impact)</option>
                          <option value="Medium">Medium (Score 3 — Moderate impact)</option>
                          <option value="Low">Low (Score 1–2 — Low impact)</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Risk Score
                        </span>
                        <span className="font-mono tabular-nums text-sm font-semibold text-blue-700 dark:text-blue-300">
                          {formData.bsriaScore ||
                            (formData.bsriaRisk === 'Critical'
                              ? 5
                              : formData.bsriaRisk === 'High'
                              ? 4
                              : formData.bsriaRisk === 'Medium'
                              ? 3
                              : 1)}{' '}
                          / 5
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: CLOC OPERATIONAL OWNERSHIP & PERMITS */}
            {activeTab === 'cloc' && (
              <div className="space-y-5 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Operational Ownership &amp; Permits (CLOC)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Assign approved contractors, Health &amp; Safety permit requirements, and statutory task notes.
                  </p>
                </div>

                {/* Assigned Contractor / Supplier */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS}>
                      Assigned Contractor / Supplier <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Approved Network
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      id="asset-contractor-select"
                      value={
                        findMatchingContractor(formData.assignedTo, contractors)?.companyName ||
                        (doesAssetMatchContractor(formData.assignedTo, 'In-House Estates')
                          ? 'In-House Estates'
                          : formData.assignedTo
                          ? '__CUSTOM__'
                          : '')
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__CUSTOM__') {
                          if (
                            doesAssetMatchContractor(formData.assignedTo, 'In-House Estates') ||
                            findMatchingContractor(formData.assignedTo, contractors)
                          ) {
                            handleChange('assignedTo', '');
                          }
                        } else {
                          handleChange('assignedTo', val);
                        }
                      }}
                      className={SELECT_CLASS}
                    >
                      <option value="">— Unassigned —</option>
                      <option value="In-House Estates">In-House Estates Team</option>
                      <optgroup label="Approved Contractors &amp; Suppliers">
                        {contractors.map((c) => (
                          <option key={c.id} value={c.companyName}>
                            {c.companyName} [{c.tradeCategory}] ({c.status})
                          </option>
                        ))}
                      </optgroup>
                      <option value="__CUSTOM__">+ Enter custom contractor</option>
                    </select>

                    <input
                      id="asset-contractor-custom-input"
                      type="text"
                      value={formData.assignedTo || ''}
                      onChange={(e) => handleChange('assignedTo', e.target.value)}
                      placeholder="Or specify custom vendor name..."
                      className={INPUT_CLASS}
                    />
                  </div>

                  {/* Matched Contractor Summary */}
                  {(() => {
                    const matchedContractor = findMatchingContractor(formData.assignedTo, contractors);
                    if (!matchedContractor) return null;

                    const isSuspended = matchedContractor.status === 'Suspended';

                    return (
                      <div
                        className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${
                          isSuspended
                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                            : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {matchedContractor.companyName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded font-mono text-[11px] font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
                              {matchedContractor.accountNumber}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 border ${
                              matchedContractor.status === 'Active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                                : matchedContractor.status === 'Suspended'
                                ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {matchedContractor.status}
                          </span>
                        </div>

                        {isSuspended && (
                          <div className="text-xs font-medium text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>This contractor is currently suspended from estate operations.</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              Contact:{' '}
                              <strong className="font-semibold text-slate-900 dark:text-white">
                                {matchedContractor.primaryContactName}
                              </strong>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              Office:{' '}
                              <strong className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {matchedContractor.officePhone}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* 24/7 Out-of-Hours Line */}
                        <div className="px-3 py-2 rounded-lg bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-900/70 flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 text-rose-900 dark:text-rose-200">
                            <PhoneCall className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            <span>
                              24/7 Emergency Hotline:{' '}
                              <strong className="font-mono tabular-nums font-semibold">
                                {matchedContractor.emergencyPhone}
                              </strong>
                            </span>
                          </div>
                          <a
                            href={`tel:${matchedContractor.emergencyPhone.replace(/\s+/g, '')}`}
                            className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-md text-xs font-medium transition-colors shrink-0"
                          >
                            Call Line
                          </a>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Permit + Lead Officer */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Health &amp; Safety Permit Requirement</label>
                    <select
                      value={formData.permitRequired || 'None'}
                      onChange={(e) => handleChange('permitRequired', e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="None">None Required</option>
                      <option value="Roof Permit (WAH)">Roof Permit (Working at Height)</option>
                      <option value="Hot Work">Hot Work Permit</option>
                      <option value="Confined Space">Confined Space Permit</option>
                      <option value="Lift Motor Room Access">Lift Motor Room Access</option>
                      <option value="LV Switchroom Authorisation">LV Switchroom Authorisation</option>
                      <option value="Gas Permit">Gas Work Permit</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>CLOC Lead Officer</label>
                    <input
                      type="text"
                      value={formData.clocOwner || ''}
                      onChange={(e) => handleChange('clocOwner', e.target.value)}
                      placeholder="e.g. Estates Compliance Lead"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                {/* Maintenance Notes & Statutory References */}
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>
                    Compliance Specifications, Task Protocol &amp; Statutory Notes
                  </label>
                  <textarea
                    rows={4}
                    value={formData.maintenanceNotes || ''}
                    onChange={(e) => handleChange('maintenanceNotes', e.target.value)}
                    placeholder="Reference statutory legislation (e.g. LOLER 1998 Regulation 9, BS 5839-1, ACOP L8), RAMS references, access keys, or task steps..."
                    className={`${INPUT_CLASS} leading-relaxed`}
                  />
                </div>
              </div>
            )}

            {/* TAB 5: MAINTENANCE LOG & AUDIT TRAIL */}
            {activeTab === 'logs' && (
              <div className="space-y-6 animate-fadeIn">
                {/* Section Header + Summary Metrics */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Maintenance History &amp; Completion Log
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Audit trail of completed PPMs, statutory inspections, and reactive callouts.
                    </p>
                  </div>

                  {onLogNewCallout && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogNewCallout(formData);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-lg transition-colors cursor-pointer self-start shrink-0"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Log Callout</span>
                    </button>
                  )}
                </div>

                {/* Breakdown & Callout Audit Summary */}
                <AssetBreakdownAuditCard
                  summary={assetAuditSummary}
                  onLogNewCallout={onLogNewCallout ? () => onLogNewCallout(formData) : undefined}
                />

                {/* Add New Maintenance Log Entry Card — Overlap-Free 2x2 Grid */}
                <div className="p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 rounded-xl space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      Record Completed Service / Maintenance Event
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Appended to asset history
                    </span>
                  </div>

                  {logValidationErr && (
                    <div className="px-3 py-2.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 rounded-lg text-xs font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      <span>{logValidationErr}</span>
                    </div>
                  )}

                  {/* 2-Column Responsive Grid (never crams 4 cols inside 768px drawer) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Completion Date + Today Button */}
                    <div className="min-w-0 space-y-1.5">
                      <label className={LABEL_CLASS}>
                        Completion Date <span className="text-rose-600">*</span>
                      </label>
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="date"
                          value={newLogDate}
                          onChange={(e) => setNewLogDate(e.target.value)}
                          required
                          className={`${INPUT_CLASS} flex-1 font-mono tabular-nums`}
                        />
                        <button
                          type="button"
                          onClick={() => setNewLogDate(new Date().toISOString().split('T')[0])}
                          className="shrink-0 px-3 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                          title="Set completion date to today"
                        >
                          Today
                        </button>
                      </div>
                    </div>

                    {/* Technician / Contractor */}
                    <div className="min-w-0 space-y-1.5">
                      <label className={LABEL_CLASS}>Technician / Contractor</label>
                      <input
                        type="text"
                        value={newLogPerformedBy}
                        onChange={(e) => setNewLogPerformedBy(e.target.value)}
                        placeholder={formData.assignedTo || 'e.g. In-House Mechanical Team'}
                        className={INPUT_CLASS}
                      />
                    </div>

                    {/* Condition / Status */}
                    <div className="min-w-0 space-y-1.5">
                      <label className={LABEL_CLASS}>Condition / Outcome</label>
                      <select
                        value={newLogCondition}
                        onChange={(e) => setNewLogCondition(e.target.value)}
                        className={SELECT_CLASS}
                      >
                        <option value="Satisfactory / Pass">Satisfactory / Pass</option>
                        <option value="Statutory Certified">Statutory Certified</option>
                        <option value="Defect Remediated">Defect Remediated</option>
                        <option value="Advisory / Monitored">Advisory / Monitored</option>
                        <option value="Requires Follow-up">Requires Follow-up</option>
                      </select>
                    </div>

                    {/* Work Order / Cert Ref */}
                    <div className="min-w-0 space-y-1.5">
                      <label className={LABEL_CLASS}>Work Order / Cert Ref</label>
                      <input
                        type="text"
                        value={newLogWO}
                        onChange={(e) => setNewLogWO(e.target.value)}
                        placeholder="e.g. WO-2026-904"
                        className={`${INPUT_CLASS} font-mono uppercase`}
                      />
                    </div>
                  </div>

                  {/* Notes Input */}
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>
                      Maintenance Notes &amp; Observations <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={newLogNotes}
                      onChange={(e) => setNewLogNotes(e.target.value)}
                      placeholder="Enter work carried out, parts replaced, statutory test readings (pressure, temperature, insulation resistance), or technician notes..."
                      className={`${INPUT_CLASS} leading-relaxed`}
                    />
                  </div>

                  {/* Card Footer Row */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncLastCompletedDate}
                        onChange={(e) => setSyncLastCompletedDate(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-600 dark:bg-slate-900 text-blue-700 focus:ring-blue-600 w-4 h-4 cursor-pointer shrink-0"
                      />
                      <span>
                        Sync &ldquo;Last Completed Date&rdquo; to{' '}
                        <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-100">
                          {newLogDate}
                        </span>
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={handleAddLogEntry}
                      className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Log Entry</span>
                    </button>
                  </div>
                </div>

                {/* Unified Audit Trail */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <ClipboardList className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>Breakdown &amp; Callout Audit Trail</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        ({unifiedAuditTimeline.length})
                      </span>
                    </h4>

                    <div className="inline-flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 self-start sm:self-auto flex-wrap">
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
                        <span>Callouts ({assetCallouts.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryFilter('reactives')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          historyFilter === 'reactives'
                            ? 'bg-white dark:bg-slate-900 text-orange-700 dark:text-orange-300 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Wrench className="w-3 h-3" />
                        <span>In-House ({assetReactiveJobs.length})</span>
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
                        PPM &amp; Service ({logCount})
                      </button>
                    </div>
                  </div>

                  {unifiedAuditTimeline.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-slate-500 dark:text-slate-400 space-y-1.5">
                      <History className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {historyFilter === 'callouts'
                          ? 'No contractor callouts logged for this asset'
                          : historyFilter === 'reactives'
                          ? 'No in-house reactive breakdowns logged for this asset'
                          : historyFilter === 'ppm'
                          ? 'No PPM or service logs recorded yet'
                          : 'No breakdowns, callouts, or maintenance logs recorded yet'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        {historyFilter === 'callouts' || historyFilter === 'reactives'
                          ? 'Reactive breakdowns and contractor callouts raised against this asset appear here automatically.'
                          : 'Use the form above to record completed PPM visits or statutory inspection certificates.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {unifiedAuditTimeline.map((entry) => {
                        if (entry.kind === 'callout') {
                          const callout = entry.callout;
                          const isHighlighted = Boolean(
                            highlightedCalloutId && highlightedCalloutId === callout.id
                          );
                          const calloutDate = new Date(callout.calloutDateTime);
                          const statusStyles =
                            callout.status === 'active'
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800'
                              : callout.status === 'ongoing'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';
                          const priorityStyles =
                            callout.priority === 'Emergency'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                              : callout.priority === 'Urgent'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

                          return (
                            <div
                              key={`callout-audit-${callout.id}`}
                              ref={isHighlighted ? highlightedCalloutRef : undefined}
                              className={`rounded-xl p-4 transition-colors space-y-3 border ${
                                isHighlighted
                                  ? 'bg-orange-50/50 dark:bg-orange-950/20 border-orange-400 dark:border-orange-500 ring-2 ring-orange-500/20'
                                  : callout.status === 'active'
                                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 border-l-4 border-l-rose-500'
                                  : callout.status === 'ongoing'
                                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 border-l-4 border-l-amber-500'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {/* Callout Header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-800">
                                    <PhoneCall className="w-3 h-3" />
                                    Callout
                                  </span>

                                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {callout.referenceNumber}
                                  </span>

                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${statusStyles}`}
                                  >
                                    {callout.status === 'active'
                                      ? 'Dispatched'
                                      : callout.status === 'ongoing'
                                      ? 'Ongoing Defect'
                                      : 'Closed'}
                                  </span>

                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${priorityStyles}`}
                                  >
                                    {callout.priority}
                                  </span>

                                  {isHighlighted && (
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-orange-600 text-white">
                                      Selected
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {onOpenCalloutDetail && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenCalloutDetail(callout)}
                                      className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Full Slip</span>
                                    </button>
                                  )}
                                  {onOpenUpdateCallout && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenUpdateCallout(callout)}
                                      className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>Update</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Callout Metadata & Defect */}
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
                                  <span className="inline-flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>
                                      Logged by:{' '}
                                      <strong className="font-medium text-slate-800 dark:text-slate-200">
                                        {callout.loggedBy}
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

                                {/* Lifecycle Steps */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                  <div className="p-3 rounded-lg bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                                    <div className="font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                                      <span>Site Attendance &amp; Diagnostic</span>
                                    </div>
                                    {callout.contractorAttended ? (
                                      <>
                                        <p className="text-slate-700 dark:text-slate-300">
                                          Engineer:{' '}
                                          <strong>
                                            {callout.attendingEngineerName || 'Contractor Engineer'}
                                          </strong>
                                          {callout.attendedDateTime && (
                                            <span className="text-slate-500 font-mono tabular-nums ml-1.5">
                                              (
                                              {new Date(callout.attendedDateTime).toLocaleString(
                                                'en-GB',
                                                { dateStyle: 'short', timeStyle: 'short' }
                                              )}
                                              )
                                            </span>
                                          )}
                                        </p>
                                        {callout.engineerNotes && (
                                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                            {callout.engineerNotes}
                                          </p>
                                        )}
                                      </>
                                    ) : (
                                      <p className="text-slate-500 dark:text-slate-400 italic">
                                        Awaiting contractor attendance on site.
                                      </p>
                                    )}
                                  </div>

                                  {callout.status === 'closed' ? (
                                    <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/70 space-y-1">
                                      <div className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                        <span>Resolution &amp; Sign-Off</span>
                                      </div>
                                      <p className="text-slate-700 dark:text-slate-300">
                                        Signed off by:{' '}
                                        <strong>{callout.signedOffBy || 'Estates Staff'}</strong>
                                        {callout.resolvedDateTime && (
                                          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums ml-1.5">
                                            (
                                            {new Date(callout.resolvedDateTime).toLocaleString(
                                              'en-GB',
                                              { dateStyle: 'short', timeStyle: 'short' }
                                            )}
                                            )
                                          </span>
                                        )}
                                      </p>
                                      {callout.resolutionNotes && (
                                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                                          {callout.resolutionNotes}
                                        </p>
                                      )}
                                    </div>
                                  ) : callout.status === 'ongoing' ? (
                                    <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/70 space-y-1">
                                      <div className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                        <Package className="w-3.5 h-3.5 shrink-0" />
                                        <span>Ongoing Follow-Up &amp; Parts</span>
                                      </div>
                                      {callout.unresolvedReason && (
                                        <p className="text-slate-700 dark:text-slate-200">
                                          <strong>Reason:</strong> {callout.unresolvedReason}
                                        </p>
                                      )}
                                      {callout.partsRequired && (
                                        <p className="text-amber-900 dark:text-amber-200">
                                          <strong>Parts:</strong> {callout.partsRequired}
                                        </p>
                                      )}
                                      {callout.temporaryMitigations && (
                                        <p className="text-slate-600 dark:text-slate-300">
                                          <strong>Mitigation:</strong> {callout.temporaryMitigations}
                                        </p>
                                      )}
                                      {callout.nextScheduledVisit && (
                                        <p className="text-blue-700 dark:text-blue-300 font-medium font-mono tabular-nums">
                                          Return ETA:{' '}
                                          {new Date(callout.nextScheduledVisit).toLocaleDateString(
                                            'en-GB'
                                          )}
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="p-3 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-800/60 space-y-1">
                                      <div className="font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 shrink-0" />
                                        <span>Dispatch Status</span>
                                      </div>
                                      <p className="text-slate-700 dark:text-slate-300">
                                        Dispatched to <strong>{callout.contractorName}</strong> under{' '}
                                        <strong>{callout.priority}</strong> SLA.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (entry.kind === 'reactive') {
                          const job = entry.job;
                          const isHighlighted = Boolean(
                            highlightedReactiveJobId && highlightedReactiveJobId === job.id
                          );
                          const createdDate = new Date(job.createdAt || job.updatedAt);
                          const latestNote =
                            job.notes && job.notes.length > 0
                              ? job.notes[job.notes.length - 1]
                              : null;

                          return (
                            <div
                              key={`reactive-audit-${job.id}`}
                              ref={isHighlighted ? highlightedCalloutRef : undefined}
                              className={`rounded-xl p-4 transition-colors space-y-3 border ${
                                isHighlighted
                                  ? 'bg-orange-50/50 dark:bg-orange-950/20 border-orange-400 dark:border-orange-500 ring-2 ring-orange-500/20'
                                  : job.status !== 'completed'
                                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 border-l-4 border-l-orange-500'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-200 border border-orange-200 dark:border-orange-800">
                                    <Wrench className="w-3 h-3" />
                                    In-House Breakdown
                                  </span>
                                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {job.referenceNumber}
                                  </span>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span
                                    className={`font-semibold ${
                                      job.status === 'completed'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : job.isPaused
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : job.status === 'ongoing'
                                        ? 'text-blue-700 dark:text-blue-400'
                                        : 'text-rose-700 dark:text-rose-400'
                                    }`}
                                  >
                                    {job.status === 'completed'
                                      ? 'Completed'
                                      : job.isPaused
                                      ? `Paused (${job.pauseReason || 'Hold'})`
                                      : job.status === 'ongoing'
                                      ? 'In Progress'
                                      : 'Reported'}
                                  </span>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="text-slate-600 dark:text-slate-400">
                                    {job.urgency}
                                  </span>
                                  {isHighlighted && (
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-orange-600 text-white">
                                      Selected
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                      {createdDate.toLocaleDateString('en-GB', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                      })}{' '}
                                      {createdDate.toLocaleTimeString('en-GB', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>
                                      Engineer:{' '}
                                      <strong className="font-medium text-slate-800 dark:text-slate-200">
                                        {job.assignedEngineerName || 'Unassigned (In-House Queue)'}
                                      </strong>
                                    </span>
                                  </span>
                                  {job.accumulatedWorkSeconds > 0 && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                      <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                        {formatWorkDuration(job.accumulatedWorkSeconds)}
                                      </span>
                                    </span>
                                  )}
                                </div>

                                <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                                  <span className="font-semibold text-orange-700 dark:text-orange-400 mr-1.5">
                                    Breakdown reported:
                                  </span>
                                  {job.description}
                                </div>

                                {(job.completionSummary || latestNote) && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                    {job.status === 'completed' && job.completionSummary && (
                                      <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/70 space-y-1">
                                        <div className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                          <span>Completion Summary</span>
                                        </div>
                                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                                          {job.completionSummary}
                                        </p>
                                      </div>
                                    )}
                                    {latestNote && (
                                      <div className="p-3 rounded-lg bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                          <ClipboardList className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                                          <span>Latest Engineer Note ({latestNote.authorName})</span>
                                        </div>
                                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                          {latestNote.text}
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
                        const isCurrentLastCompleted =
                          formData.lastCompletedDate === log.completedDate;

                        let badgeColor =
                          'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700';
                        if (
                          log.conditionFound?.toLowerCase().includes('pass') ||
                          log.conditionFound?.toLowerCase().includes('satisfactory')
                        ) {
                          badgeColor =
                            'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';
                        } else if (log.conditionFound?.toLowerCase().includes('cert')) {
                          badgeColor =
                            'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800';
                        } else if (
                          log.conditionFound?.toLowerCase().includes('remediat') ||
                          log.conditionFound?.toLowerCase().includes('repair')
                        ) {
                          badgeColor =
                            'bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 border-cyan-200 dark:border-cyan-800';
                        } else if (
                          log.conditionFound?.toLowerCase().includes('follow') ||
                          log.conditionFound?.toLowerCase().includes('advis')
                        ) {
                          badgeColor =
                            'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800';
                        }

                        return (
                          <div
                            key={log.id || index}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl p-4 transition-colors space-y-2.5"
                          >
                            {/* Log Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                  <CalendarCheck2 className="w-3 h-3" />
                                  PPM / Service
                                </span>

                                <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  {log.completedDate}
                                </span>

                                {log.conditionFound && (
                                  <span
                                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${badgeColor}`}
                                  >
                                    {log.conditionFound}
                                  </span>
                                )}

                                {log.workOrderNumber && (
                                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                                    {log.workOrderNumber}
                                  </span>
                                )}

                                {isCurrentLastCompleted && (
                                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    Last completed
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {!isCurrentLastCompleted && (
                                  <button
                                    type="button"
                                    onClick={() => handleSyncExistingLogDate(log.completedDate)}
                                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                                    title="Set this date as the asset's Last Completed Date"
                                  >
                                    Set as last completed
                                  </button>
                                )}

                                {deletingLogId === log.id ? (
                                  <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2 py-0.5 rounded-md animate-fadeIn">
                                    <span className="text-[11px] font-medium text-rose-800 dark:text-rose-200">
                                      Remove?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLogEntry(log.id)}
                                      className="text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 px-2 py-0.5 rounded cursor-pointer"
                                    >
                                      Yes
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeletingLogId(null)}
                                      className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-1 py-0.5 cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDeletingLogId(log.id)}
                                    className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Delete log entry"
                                    aria-label="Delete log entry"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Technician & Notes */}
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
              </div>
            )}
          </div>

          {/* Sticky Bottom Action Footer (Always Visible, Zero Wrapping Collisions) */}
          <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75">
            {showDeleteConfirm ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3.5 rounded-xl animate-fadeIn">
                <div className="flex items-start gap-2.5 text-rose-900 dark:text-rose-200 text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Permanently delete{' '}
                      <span className="font-mono">{formData.assetCode}</span>
                      {formData.assetDescription ? ` (${formData.assetDescription})` : ''}?
                    </p>
                    <p className="text-rose-700 dark:text-rose-300 mt-0.5">
                      This removes the asset and all its maintenance logs from the register.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id="confirm-delete-asset-btn"
                    onClick={handleExecuteDelete}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Left Secondary Utilities */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {onDelete && (
                    <button
                      type="button"
                      id="btn-delete-asset-open"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-transparent hover:border-rose-200 dark:hover:border-rose-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Delete this asset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id="btn-footer-export-single-pdf"
                    onClick={handleExportPdf}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="Export Asset Compliance Passport & Audit PDF"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>PDF</span>
                  </button>

                  {onOpenQRSticker && (
                    <button
                      type="button"
                      id="btn-footer-qr-sticker"
                      onClick={() => onOpenQRSticker(formData)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Generate & Print QR Code Sticker for Physical Tagging"
                    >
                      <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>QR Tag</span>
                    </button>
                  )}

                  {onCloneAsset && (
                    <button
                      type="button"
                      id="btn-footer-clone-asset"
                      onClick={() => onCloneAsset(formData)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Duplicate & clone this asset into a new record"
                    >
                      <Copy className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Clone</span>
                    </button>
                  )}
                </div>

                {/* Right Primary Actions */}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    id="btn-save-asset-window"
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    {saveSuccess ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </footer>
        </form>
      </SlideOverDrawer>

      {/* Reusable Confirmation Dialog with Before/After Diff */}
      <ConfirmationDialog<AssetItem>
        isOpen={isConfirmModalOpen}
        title="Review & Confirm Asset Changes"
        subtitle="Please review the modified attributes before updating the register."
        targetLabel={`${formData.assetCode} - ${formData.assetDescription || 'Asset'}`}
        entityType="asset"
        originalData={asset}
        newData={{
          ...formData,
          assetSystem: toNaturalLanguageSystem(formData.assetSystem),
        }}
        onConfirm={executeCommitSave}
        onCancel={() => setIsConfirmModalOpen(false)}
        confirmLabel="YES, Apply Changes"
        cancelLabel="NO, Return to Editing"
      />
    </>
  );
};
