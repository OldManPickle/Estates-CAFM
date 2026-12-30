import React, { Suspense, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitMerge,
  HardDrive,
  PhoneCall,
  QrCode,
  RotateCcw,
  ShieldCheck,
  UploadCloud,
  Users,
} from 'lucide-react';
import { AssetItem, CalloutRecord, ComplianceDocument, ContractorSupplier } from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import {
  downloadComplianceDocumentsCsv,
  summarizeDocumentCompliance,
} from '../services/documentVaultService';
import {
  type CompliancePackType,
  type ExportScope,
  getOverdueAndDueSoonAssets,
  getStatutoryAssets,
  resolveAssetsByScope,
} from '../utils/assetExportScopes';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { ExceptionDot, getSfg20CriticalityMeta } from './shared/StatusHairline';
import { buildTamperEvidentBundleManifest } from '../utils/auditBundleChecksum';

const MonthlyFailureRiskTrendChart = lazyWithRetry(() =>
  import('./data-hub/MonthlyFailureRiskTrendChart').then((m) => ({
    default: m.MonthlyFailureRiskTrendChart,
  }))
);

const downloadAssetRegisterTemplate = async (format: 'xlsx' | 'csv', companyName?: string) => {
  const mod = await import('../utils/cafmDataEngine');
  return mod.downloadAssetRegisterTemplate(format, companyName);
};

const downloadPpmScheduleTemplate = async (format: 'xlsx' | 'csv') => {
  const mod = await import('../utils/cafmDataEngine');
  return mod.downloadPpmScheduleTemplate(format);
};

const downloadContractorsTemplate = async (format: 'xlsx' | 'csv') => {
  const mod = await import('../utils/cafmDataEngine');
  return mod.downloadContractorsTemplate(format);
};

import {
  resolveAsset360GroupsByMode,
  type AssetGroupSummary,
} from '../utils/asset360';
import type { AssetNameAliasRule, ExplicitAssetGroup } from '../types';

export type DataHubTab = 'ingestion' | 'exports' | 'templates';

interface DataHubViewProps {
  activeCompanyName: string;
  assets: AssetItem[];
  filteredAssets: AssetItem[];
  selectedIds: string[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  documents?: ComplianceDocument[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  tenantId?: string;
  isDemoMode?: boolean;
  initialTab?: DataHubTab;
  onOpenAssetImport: () => void;
  onOpenPpmScheduleImport: () => void;
  onOpenContractorImport: () => void;
  onExportAssetsScoped: (scope: ExportScope, format: 'xlsx' | 'csv' | 'pdf' | 'ppm-matrix') => Promise<void> | void;
  onExportCompliancePack: (packType: CompliancePackType, format: 'xlsx' | 'csv' | 'pdf') => Promise<void> | void;
  onExportGroupAuditBundlePdf?: (group: AssetGroupSummary) => Promise<void> | void;
  onExportContractors: (format: 'xlsx' | 'csv') => void;
  onExportCallouts: (format: 'xlsx' | 'csv') => void;
  onOpenQRStickerSheet: () => void;
  onOpenCloudSync?: () => void;
  onNavigateToRegister: () => void;
}

export const DataHubView: React.FC<DataHubViewProps> = ({
  activeCompanyName,
  assets,
  filteredAssets,
  selectedIds,
  contractors,
  callouts,
  reactiveJobs = [],
  documents = [],
  explicitGroups = [],
  aliasRules = [],
  tenantId,
  isDemoMode = false,
  initialTab = 'exports',
  onOpenAssetImport,
  onOpenPpmScheduleImport,
  onOpenContractorImport,
  onExportAssetsScoped,
  onExportCompliancePack,
  onExportGroupAuditBundlePdf,
  onExportContractors,
  onExportCallouts,
  onOpenQRStickerSheet,
  onOpenCloudSync,
  onNavigateToRegister,
}) => {
  const [activeTab, setActiveTab] = useState<DataHubTab>(initialTab);
  const [exportScope, setExportScope] = useState<ExportScope>(
    selectedIds.length > 0 ? 'selected' : filteredAssets.length < assets.length ? 'filtered' : 'all'
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [bundleGroupScopeId, setBundleGroupScopeId] = useState<string>('all');
  const [bundleSfg20Tiers, setBundleSfg20Tiers] = useState<Record<'Red' | 'Pink' | 'Amber' | 'Green', boolean>>({
    Red: true,
    Pink: true,
    Amber: false,
    Green: false,
  });

  const bundleGroupOptions = useMemo(() => {
    const explicit = resolveAsset360GroupsByMode({
      assets,
      tenantId,
      explicitGroups,
      aliasRules,
      mode: 'explicit',
    }).filter((g) => g.memberAssets.length > 0);
    const sameName = resolveAsset360GroupsByMode({
      assets,
      tenantId,
      explicitGroups,
      aliasRules,
      mode: 'same_name_site',
      onlyMultiUnitForSmart: true,
    });
    const category = resolveAsset360GroupsByMode({
      assets,
      tenantId,
      explicitGroups,
      aliasRules,
      mode: 'type_category',
    }).filter((g) => g.memberAssets.length > 0);

    const byId = new Map<string, AssetGroupSummary>();
    [...explicit, ...sameName, ...category].forEach((g) => byId.set(g.id, g));
    return { explicit, sameName, category, byId };
  }, [assets, tenantId, explicitGroups, aliasRules]);

  const selectedBundleGroup =
    bundleGroupScopeId !== 'all' ? bundleGroupOptions.byId.get(bundleGroupScopeId) || null : null;

  const bundlePreview = useMemo(() => {
    const tierCounts: Record<'Red' | 'Pink' | 'Amber' | 'Green', number> = {
      Red: 0,
      Pink: 0,
      Amber: 0,
      Green: 0,
    };
    const activeAssets = selectedBundleGroup
      ? selectedBundleGroup.memberAssets
      : assets.filter((a) => !a.isVirtualParent);
    const matchingAssets: AssetItem[] = [];
    for (const a of activeAssets) {
      const code = getSfg20CriticalityMeta(a.sfg20Tier).code;
      tierCounts[code]++;
      if (bundleSfg20Tiers[code]) matchingAssets.push(a);
    }
    const matchingAssetIds = new Set(matchingAssets.map((a) => a.id));
    const matchingDocs = documents.filter(
      (d) =>
        (d.assetId && matchingAssetIds.has(d.assetId)) ||
        (!selectedBundleGroup &&
          (d.category === 'statutory_certificate' ||
            d.category === 'insurance' ||
            d.category === 'accreditation'))
    );
    const matchingCallouts = callouts.filter(
      (c) => c.assetId && matchingAssetIds.has(c.assetId)
    );
    const overdueCount = getOverdueAndDueSoonAssets(matchingAssets, 30).length;
    const tierLabel =
      Object.entries(bundleSfg20Tiers)
        .filter(([, on]) => on)
        .map(([k]) => `SFG20-${k}`)
        .join('+') || 'All';
    const manifest = buildTamperEvidentBundleManifest({
      scopeType: selectedBundleGroup ? 'group' : 'estate_compliance',
      scopeLabel: selectedBundleGroup ? `${selectedBundleGroup.name} · ${tierLabel}` : tierLabel,
      companyName: activeCompanyName,
      exportedBy: 'Compliance Bundle Builder',
      exportedAtIso: new Date().toISOString().slice(0, 10),
      recordIds: [
        ...matchingAssets.map((a) => a.id),
        ...matchingDocs.map((d) => d.id),
        ...matchingCallouts.map((c) => c.id),
      ],
    });
    return {
      tierCounts,
      matchingAssets,
      matchingDocs,
      matchingCallouts,
      overdueCount,
      fingerprintShort: manifest.fingerprintShort,
    };
  }, [assets, documents, callouts, bundleSfg20Tiers, activeCompanyName, selectedBundleGroup]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  type TrendDatePreset = '12m' | '6m' | '3m' | 'ytd' | 'custom';

  const getPresetRange = (preset: Exclude<TrendDatePreset, 'custom'>): { start: string; end: string } => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const toIso = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    if (preset === 'ytd') {
      return { start: `${y}-01-01`, end: todayIso };
    }
    const monthsBack = preset === '3m' ? 2 : preset === '6m' ? 5 : 11;
    const startDt = new Date(y, m - monthsBack, 1);
    return { start: toIso(startDt), end: todayIso };
  };

  const defaultRange = useMemo(() => getPresetRange('12m'), [todayIso]);
  const [trendDatePreset, setTrendDatePreset] = useState<TrendDatePreset>('12m');
  const [trendStartDate, setTrendStartDate] = useState<string>(defaultRange.start);
  const [trendEndDate, setTrendEndDate] = useState<string>(defaultRange.end);

  const handleSelectDatePreset = (preset: Exclude<TrendDatePreset, 'custom'>) => {
    const next = getPresetRange(preset);
    setTrendDatePreset(preset);
    setTrendStartDate(next.start);
    setTrendEndDate(next.end);
  };

  const handleStartDateChange = (nextStart: string) => {
    if (!nextStart) return;
    setTrendDatePreset('custom');
    setTrendStartDate(nextStart);
    if (trendEndDate && nextStart > trendEndDate) {
      setTrendEndDate(nextStart);
    }
  };

  const handleEndDateChange = (nextEnd: string) => {
    if (!nextEnd) return;
    setTrendDatePreset('custom');
    setTrendEndDate(nextEnd);
    if (trendStartDate && nextEnd < trendStartDate) {
      setTrendStartDate(nextEnd);
    }
  };

  const handleResetDateRange = () => {
    handleSelectDatePreset('12m');
  };

  const formatCompactUkDate = (iso: string): string => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const [y, m, d] = iso.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${String(d).padStart(2, '0')} ${months[m - 1] || ''} ${y}`;
  };

  const isDateRangeNarrowed =
    trendDatePreset !== '12m' ||
    trendStartDate !== defaultRange.start ||
    trendEndDate !== defaultRange.end;

  const activeDateRangeLabel = useMemo(
    () => `${formatCompactUkDate(trendStartDate)} – ${formatCompactUkDate(trendEndDate)}`,
    [trendStartDate, trendEndDate]
  );

  const statutoryAssets = useMemo(() => getStatutoryAssets(assets), [assets]);
  const overdueAndSoonAssets = useMemo(() => getOverdueAndDueSoonAssets(assets, 30), [assets]);
  const overdueCount = useMemo(
    () => overdueAndSoonAssets.filter((a) => a.nextDueDate && a.nextDueDate < todayIso).length,
    [overdueAndSoonAssets, todayIso]
  );
  const dueSoonCount = overdueAndSoonAssets.length - overdueCount;

  const effectiveScope: ExportScope =
    exportScope === 'selected' && selectedIds.length === 0 ? 'all' : exportScope;

  const scopedAssets = useMemo(
    () =>
      resolveAssetsByScope({
        scope: effectiveScope,
        allAssets: assets,
        filteredAssets,
        selectedIds,
      }),
    [effectiveScope, assets, filteredAssets, selectedIds]
  );

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    window.setTimeout(() => {
      setFeedbackMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const runAction = async (key: string, fn: () => Promise<void> | void, successMsg: string) => {
    setBusyKey(key);
    try {
      await fn();
      showFeedback(successMsg);
    } finally {
      setBusyKey(null);
    }
  };

  const scopeLabelText =
    effectiveScope === 'selected'
      ? `Selected Rows (${scopedAssets.length})`
      : effectiveScope === 'filtered'
        ? `Currently Filtered View (${scopedAssets.length})`
        : `All Company Records (${scopedAssets.length})`;

  return (
    <div id="cafm-data-hub-view" className="space-y-5">
      {/* Page Header & KPI Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <Database className="w-4 h-4 shrink-0" />
              <span>CAFM Data Operations</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-600 dark:text-slate-300 truncate">{activeCompanyName}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
              Data Ingestion, Compliance Packs &amp; Reporting
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Import spreadsheets with interactive column mapping and Asset Code smart merge, or generate scoped audit packs strictly isolated to {activeCompanyName}.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={onOpenAssetImport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Launch Import Wizard</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToRegister}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Asset Register</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Company Dataset Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          {[
            { label: 'Company Assets', value: assets.length, sub: `${filteredAssets.length} in active filter`, tone: 'text-slate-900 dark:text-white' },
            { label: 'Statutory SFG20', value: statutoryAssets.length, sub: 'Mandatory legal scope', tone: 'text-rose-700 dark:text-rose-400' },
            { label: 'Overdue & ≤30d', value: overdueAndSoonAssets.length, sub: `${overdueCount} overdue · ${dueSoonCount} due soon`, tone: overdueCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400' },
            { label: 'Contractors', value: contractors.length, sub: 'Approved vendor directory', tone: 'text-slate-900 dark:text-white' },
            { label: 'Reactive Callouts', value: callouts.length, sub: 'Logged breakdown tickets', tone: 'text-slate-900 dark:text-white' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="px-3.5 py-2.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{stat.label}</div>
              <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${stat.tone}`}>{stat.value}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{stat.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedbackMessage && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* Data Hub Trend Date Range Picker Filter Bar */}
      <div
        id="data-hub-trend-date-range-bar"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
            <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Trend Date Range</span>
          </div>

          <div
            role="group"
            aria-label="Trend date range presets"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            {(
              [
                { id: '12m' as const, label: 'Last 12M' },
                { id: '6m' as const, label: 'Last 6M' },
                { id: '3m' as const, label: 'Last 3M' },
                { id: 'ytd' as const, label: 'YTD' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectDatePreset(preset.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  trendDatePreset === preset.id
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium whitespace-nowrap">From</span>
            <input
              id="data-hub-date-from"
              type="date"
              value={trendStartDate}
              max={trendEndDate || todayIso}
              onChange={(e) => handleStartDateChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
            />
          </label>

          <span className="text-xs text-slate-400 dark:text-slate-600" aria-hidden="true">
            to
          </span>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span className="sr-only">To</span>
            <input
              id="data-hub-date-to"
              type="date"
              value={trendEndDate}
              min={trendStartDate}
              max={todayIso}
              onChange={(e) => handleEndDateChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
            />
          </label>

          {isDateRangeNarrowed && (
            <button
              type="button"
              onClick={handleResetDateRange}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Reset date range to Last 12 Months"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 12-Month Asset Failure & BSRIA Risk Score Trend (lazy-loaded Recharts Line Chart) */}
      <Suspense
        fallback={
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 h-64 animate-pulse flex items-center justify-center text-xs text-slate-400">
            Loading 12-month risk trend chart...
          </div>
        }
      >
        <MonthlyFailureRiskTrendChart
          activeCompanyName={activeCompanyName}
          assets={assets}
          callouts={callouts}
          reactiveJobs={reactiveJobs}
          startDate={trendStartDate}
          endDate={trendEndDate}
          dateRangeLabel={activeDateRangeLabel}
          isDateRangeNarrowed={isDateRangeNarrowed}
          onResetDateRange={handleResetDateRange}
        />
      </Suspense>

      {/* Workspace Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'exports' as DataHubTab, label: 'Export & Compliance Packs', icon: Download },
            { id: 'ingestion' as DataHubTab, label: 'Data Ingestion', icon: UploadCloud },
            { id: 'templates' as DataHubTab, label: 'CAFM Templates (.xlsx & .csv)', icon: FileSpreadsheet },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'border-blue-700 dark:border-blue-400 text-blue-700 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DATA INGESTION */}
      {activeTab === 'ingestion' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Asset Register Import Wizard */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    4-Step CAFM Wizard
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Import Asset Register
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Upload any `.xlsx`, `.xls`, or `.csv` workbook. Pick the worksheet tab, map columns interactively, resolve validation errors inline, and Smart Merge by Asset Code with zero duplicates.
                  </p>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 pt-1">
                  <div className="flex items-center gap-1.5">
                    <GitMerge className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Upserts matched Asset Codes &amp; preserves service logs</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Auto-infers SFG20 Tier, BSRIA Risk &amp; PPM intervals</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onOpenAssetImport}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Open Asset Import Wizard</span>
                </button>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>Templates:</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        downloadAssetRegisterTemplate('xlsx', activeCompanyName);
                        showFeedback('Downloaded Asset Register Excel template (.xlsx)');
                      }}
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadAssetRegisterTemplate('csv', activeCompanyName);
                        showFeedback('Downloaded Asset Register CSV template (.csv)');
                      }}
                      className="font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* PPM Schedule Importer */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400">
                    <CalendarRange className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                    SFG20 Schedule Sync
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Import PPM Schedule
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Match contractor service schedules against your existing assets to bulk-update PPM frequencies, next service due dates, and assigned contractors with full before/after diff review.
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onOpenPpmScheduleImport}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Open PPM Schedule Importer</span>
                </button>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>Templates:</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          'tpl-ppm-xlsx',
                          () => downloadPpmScheduleTemplate('xlsx'),
                          'Downloaded PPM Schedule Excel template (.xlsx)'
                        )
                      }
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          'tpl-ppm-csv',
                          () => downloadPpmScheduleTemplate('csv'),
                          'Downloaded PPM Schedule CSV template (.csv)'
                        )
                      }
                      className="font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Contractors Import */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                    <Users className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Supply Chain Directory
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Import Contractors
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Onboard approved FM vendors with trade categories, account numbers, 24/7 emergency callout numbers, SLA tiers, and insurance/contract renewal dates.
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onOpenContractorImport}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Open Contractor Importer</span>
                </button>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>Templates:</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          'tpl-con-xlsx',
                          () => downloadContractorsTemplate('xlsx'),
                          'Downloaded Contractors Excel template (.xlsx)'
                        )
                      }
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          'tpl-con-csv',
                          () => downloadContractorsTemplate('csv'),
                          'Downloaded Contractors CSV template (.csv)'
                        )
                      }
                      className="font-semibold text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-slate-800 dark:text-slate-200">CAFM Data Hygiene Safeguards:</span>
            <span>Strict per-company isolation ({activeCompanyName})</span>
            <span>·</span>
            <span>Smart Merge matches normalized Asset Codes</span>
            <span>·</span>
            <span>Pre-import snapshot captured for instant Undo</span>
          </div>
        </div>
      )}

      {/* TAB 2: EXPORT & COMPLIANCE PACKS */}
      {activeTab === 'exports' && (
        <div className="space-y-5">
          {/* Interactive Compliance Bundle Builder with SFG20 Criticality Dots & Live Preview Counts */}
          <section
            id="compliance-bundle-builder"
            className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#111827] dark:text-slate-200" />
                  <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                    Compliance Audit Bundle Builder
                  </h2>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#6B7280] dark:text-slate-300">
                    {bundlePreview.fingerprintShort}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                  Select SFG20 criticality tiers below to preview live asset, certificate, and overdue counts before generating a tamper-evident bundle.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  id="bundle-builder-group-scope-select"
                  aria-label="Scope Compliance Audit Bundle to an Asset Group or Same-Name Set"
                  value={bundleGroupScopeId}
                  onChange={(e) => setBundleGroupScopeId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs font-medium text-[#111827] dark:text-slate-100 max-w-[260px]"
                >
                  <option value="all">Scope: All Company Assets</option>
                  {bundleGroupOptions.explicit.length > 0 && (
                    <optgroup label="Explicit Plant Groups">
                      {bundleGroupOptions.explicit.map((g) => (
                        <option key={g.id} value={g.id}>
                          [Explicit · {g.memberAssets.length}] {g.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {bundleGroupOptions.sameName.length > 0 && (
                    <optgroup label="Same-Name Sets (Site-Scoped)">
                      {bundleGroupOptions.sameName.map((g) => (
                        <option key={g.id} value={g.id}>
                          [Same Name · {g.memberAssets.length}] {g.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {bundleGroupOptions.category.length > 0 && (
                    <optgroup label="Type / Category Sets">
                      {bundleGroupOptions.category.map((g) => (
                        <option key={g.id} value={g.id}>
                          [Category · {g.memberAssets.length}] {g.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                <button
                  id="compliance-bundle-export-pdf-btn"
                  type="button"
                  disabled={busyKey !== null || bundlePreview.matchingAssets.length === 0}
                  onClick={() =>
                    void runAction(
                      'bundle-builder-pdf',
                      async () => {
                        if (selectedBundleGroup && onExportGroupAuditBundlePdf) {
                          const filteredGroup: AssetGroupSummary = {
                            ...selectedBundleGroup,
                            memberAssets: bundlePreview.matchingAssets,
                          };
                          await onExportGroupAuditBundlePdf(filteredGroup);
                        } else {
                          await onExportCompliancePack('statutory', 'pdf');
                        }
                      },
                      `Exported tamper-evident Compliance Bundle PDF (${
                        selectedBundleGroup ? `${selectedBundleGroup.name} · ` : ''
                      }${bundlePreview.matchingAssets.length} assets · ${bundlePreview.fingerprintShort})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>
                    {selectedBundleGroup ? 'Export Group Audit PDF' : 'Export Tamper-Evident PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busyKey !== null || bundlePreview.matchingAssets.length === 0}
                  onClick={() =>
                    void runAction(
                      'bundle-builder-xlsx',
                      async () => {
                        await onExportCompliancePack('statutory', 'xlsx');
                      },
                      `Exported Compliance Bundle Excel (${bundlePreview.matchingAssets.length} assets · ${bundlePreview.fingerprintShort})`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#F3F4F6] text-[#111827] dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#6B7280]" />
                  <span>Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* Visual SFG20 Criticality Tier Selector Pills (Red / Pink / Amber / Green) */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="SFG20 criticality tiers">
              {(
                [
                  { code: 'Red' as const, label: 'SFG20 Red · Statutory', severity: 'sfg20_red' as const },
                  { code: 'Pink' as const, label: 'SFG20 Pink · Mandatory', severity: 'sfg20_pink' as const },
                  { code: 'Amber' as const, label: 'SFG20 Amber · Optimal', severity: 'sfg20_amber' as const },
                  { code: 'Green' as const, label: 'SFG20 Green · Discretionary', severity: 'sfg20_green' as const },
                ]
              ).map((tier) => {
                const selected = bundleSfg20Tiers[tier.code];
                return (
                  <button
                    key={tier.code}
                    type="button"
                    data-sfg20-tier-pill={tier.code}
                    onClick={() =>
                      setBundleSfg20Tiers((prev) => ({ ...prev, [tier.code]: !prev[tier.code] }))
                    }
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-900 border-[#111827] dark:border-white'
                        : 'bg-[#F8F9FA] dark:bg-slate-950/60 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <ExceptionDot status={tier.severity} size="sm" />
                    <span>{tier.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        selected ? 'text-slate-300 dark:text-slate-600' : 'text-[#6B7280]'
                      }`}
                    >
                      {bundlePreview.tierCounts[tier.code]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Preview Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#E5E7EB] dark:border-slate-800">
              <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-[#6B7280]">Assets Included</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                  {bundlePreview.matchingAssets.length}
                </div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-[#6B7280]">Certificates &amp; Docs</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                  {bundlePreview.matchingDocs.length}
                </div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-[#6B7280]">Overdue / Due ≤30d</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    bundlePreview.overdueCount > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-[#111827] dark:text-white'
                  }`}
                >
                  {bundlePreview.overdueCount}
                </div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800">
                <div className="text-[10px] font-semibold uppercase text-[#6B7280]">Linked Call-Outs</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#111827] dark:text-white">
                  {bundlePreview.matchingCallouts.length}
                </div>
              </div>
            </div>
          </section>

          {/* One-Click Statutory & Overdue Compliance Packs */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                One-Click Compliance Packs ({activeCompanyName})
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Statutory SFG20 Pack */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Statutory SFG20 Compliance Pack
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Dedicated audit register of all legal &amp; statutory assets (Fire, LOLER, Gas, Water Hygiene/L8, Pressure Vessels) with executive summary sheet.
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                      {statutoryAssets.length}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Assets</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyKey !== null || statutoryAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-stat-xlsx',
                        async () => {
                          await onExportCompliancePack('statutory', 'xlsx');
                        },
                        `Exported Statutory SFG20 Excel Pack (${statutoryAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel Pack (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || statutoryAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-stat-pdf',
                        async () => {
                          await onExportCompliancePack('statutory', 'pdf');
                        },
                        `Generated Statutory SFG20 PDF Audit Pack (${statutoryAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-950 border border-rose-200 dark:border-rose-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>PDF Audit Pack</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || statutoryAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-stat-csv',
                        async () => {
                          await onExportCompliancePack('statutory', 'csv');
                        },
                        `Exported Statutory SFG20 CSV (${statutoryAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Overdue & Due <=30d Pack */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Overdue &amp; Due ≤30 Days Exception Pack
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Action-prioritized contractor dispatch list sorted by days overdue (
                        <span className="font-mono tabular-nums font-semibold">{overdueCount}</span> overdue ·{' '}
                        <span className="font-mono tabular-nums font-semibold">{dueSoonCount}</span> due within 30 days).
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {overdueAndSoonAssets.length}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Urgent</div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={busyKey !== null || overdueAndSoonAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-due-xlsx',
                        async () => {
                          await onExportCompliancePack('overdue-30d', 'xlsx');
                        },
                        `Exported Overdue & Due <=30d Excel Pack (${overdueAndSoonAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel Pack (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || overdueAndSoonAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-due-pdf',
                        async () => {
                          await onExportCompliancePack('overdue-30d', 'pdf');
                        },
                        `Generated Overdue & Due <=30d PDF Audit Pack (${overdueAndSoonAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-950 border border-amber-200 dark:border-amber-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>PDF Audit Pack</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey !== null || overdueAndSoonAssets.length === 0}
                    onClick={() =>
                      void runAction(
                        'pack-due-csv',
                        async () => {
                          await onExportCompliancePack('overdue-30d', 'csv');
                        },
                        `Exported Overdue & Due <=30d CSV (${overdueAndSoonAssets.length} assets)`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Compliance Certificate Vault Index Export */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Compliance Certificate &amp; Document Vault Index
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Audit-ready CSV index of all{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                      {documents.length}
                    </span>{' '}
                    stored certificates, RAMS, insurance PDFs, and expiry dates (
                    {summarizeDocumentCompliance(documents).expiredCount} expired ·{' '}
                    {summarizeDocumentCompliance(documents).expiring30Count} due ≤30d).
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busyKey !== null || documents.length === 0}
                onClick={() =>
                  void runAction(
                    'vault-index-csv',
                    () => downloadComplianceDocumentsCsv(documents, activeCompanyName),
                    `Exported Certificate Vault Index CSV (${documents.length} documents)`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Vault CSV</span>
              </button>
            </div>
          </div>

          {/* Scoped Asset Register & PPM Matrix Exports */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Scoped Asset Register &amp; 52-Week PPM Exports
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose exactly which slice of {activeCompanyName}&apos;s register to export below.
                </p>
              </div>

              {/* Scope Selector */}
              <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1 flex-wrap">
                {(
                  [
                    { id: 'all' as ExportScope, label: 'All Company', count: assets.length, disabled: false },
                    { id: 'filtered' as ExportScope, label: 'Filtered View', count: filteredAssets.length, disabled: false },
                    { id: 'selected' as ExportScope, label: 'Selected Rows', count: selectedIds.length, disabled: selectedIds.length === 0 },
                  ] as const
                ).map((opt) => {
                  const active = effectiveScope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => setExportScope(opt.id)}
                      title={opt.disabled ? 'Select rows in the Asset Register first' : undefined}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}{' '}
                      <span className="font-mono tabular-nums text-[11px] opacity-80">({opt.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                {
                  key: 'asset-xlsx',
                  title: 'Excel Register (.xlsx)',
                  desc: 'Full SFG20, BSRIA & service log workbook',
                  icon: FileSpreadsheet,
                  iconTone: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
                  onClick: () =>
                    void runAction(
                      'asset-xlsx',
                      () => onExportAssetsScoped(effectiveScope, 'xlsx'),
                      `Exported Excel Register — ${scopeLabelText}`
                    ),
                },
                {
                  key: 'asset-csv',
                  title: 'CSV Register (.csv)',
                  desc: 'UTF-8 RFC-4180 file for BI & ERP tools',
                  icon: FileText,
                  iconTone: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800',
                  onClick: () =>
                    void runAction(
                      'asset-csv',
                      () => onExportAssetsScoped(effectiveScope, 'csv'),
                      `Exported CSV Register — ${scopeLabelText}`
                    ),
                },
                {
                  key: 'asset-pdf',
                  title: 'PDF Audit Report',
                  desc: 'Executive landscape compliance report',
                  icon: FileCheck2,
                  iconTone: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60',
                  onClick: () =>
                    void runAction(
                      'asset-pdf',
                      () => onExportAssetsScoped(effectiveScope, 'pdf'),
                      `Generated PDF Audit Report — ${scopeLabelText}`
                    ),
                },
                {
                  key: 'asset-ppm',
                  title: '52-Week PPM Matrix',
                  desc: 'Annual statutory servicing schedule (.xlsx)',
                  icon: CalendarRange,
                  iconTone: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60',
                  onClick: () =>
                    void runAction(
                      'asset-ppm',
                      () => onExportAssetsScoped(effectiveScope, 'ppm-matrix'),
                      `Exported 52-Week PPM Matrix — ${scopeLabelText}`
                    ),
                },
                {
                  key: 'asset-qr',
                  title: 'QR Sticker Sheet',
                  desc: 'Printable asset tags & mobile passports',
                  icon: QrCode,
                  iconTone: 'text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60',
                  onClick: onOpenQRStickerSheet,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.key}
                    type="button"
                    disabled={busyKey !== null || (card.key !== 'asset-qr' && scopedAssets.length === 0)}
                    onClick={card.onClick}
                    className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex flex-col justify-between gap-3"
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.iconTone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{card.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {card.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operations & Backups: Contractors, Callouts & Database Snapshots */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Contractors Directory Export */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Contractors &amp; Suppliers</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Contacts, trades, 24/7 hotlines, SLAs &amp; renewal dates.
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                  {contractors.length}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={contractors.length === 0}
                  onClick={() => {
                    onExportContractors('xlsx');
                    showFeedback(`Exported Contractors Directory Excel (${contractors.length} vendors)`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={contractors.length === 0}
                  onClick={() => {
                    onExportContractors('csv');
                    showFeedback(`Exported Contractors Directory CSV (${contractors.length} vendors)`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Reactive Callouts Export */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 shrink-0">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reactive Callouts Log</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Fault history, SLA priorities, attendance &amp; resolutions.
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                  {callouts.length}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={callouts.length === 0}
                  onClick={() => {
                    onExportCallouts('xlsx');
                    showFeedback(`Exported Reactive Callouts Excel (${callouts.length} tickets)`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={callouts.length === 0}
                  onClick={() => {
                    onExportCallouts('csv');
                    showFeedback(`Exported Reactive Callouts CSV (${callouts.length} tickets)`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Database Snapshots & Backups */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 shrink-0">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Database Snapshots</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Create full JSON point-in-time backups or restore archived company snapshots.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                {!isDemoMode && onOpenCloudSync ? (
                  <button
                    type="button"
                    onClick={onOpenCloudSync}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Open Snapshots &amp; Backups</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    Available when signed in to a live company workspace
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CAFM TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {[
            {
              id: 'asset-register',
              title: 'CAFM Asset Register Template',
              meta: '18 standard columns · Includes SFG20/BSRIA sample rows & Field Guide sheet',
              desc: 'Use this template for onboarding buildings, mechanical/electrical plant, and fire safety assets into the 4-step Import Wizard.',
              onXlsx: () => {
                downloadAssetRegisterTemplate('xlsx', activeCompanyName);
                showFeedback('Downloaded CAFM Asset Register Excel template (.xlsx)');
              },
              onCsv: () => {
                downloadAssetRegisterTemplate('csv', activeCompanyName);
                showFeedback('Downloaded CAFM Asset Register CSV template (.csv)');
              },
            },
            {
              id: 'ppm-schedule',
              title: 'PPM Maintenance Schedule Template',
              meta: '8 schedule columns · Matches existing Asset Codes cleanly',
              desc: 'Send to external maintenance contractors so they can return updated service frequencies, next due dates, and completion statuses ready for instant diff-import.',
              onXlsx: () =>
                void runAction(
                  'dl-ppm-xlsx',
                  () => downloadPpmScheduleTemplate('xlsx'),
                  'Downloaded PPM Schedule Excel template (.xlsx)'
                ),
              onCsv: () =>
                void runAction(
                  'dl-ppm-csv',
                  () => downloadPpmScheduleTemplate('csv'),
                  'Downloaded PPM Schedule CSV template (.csv)'
                ),
            },
            {
              id: 'contractors',
              title: 'Contractors & Vendors Directory Template',
              meta: '13 supply-chain columns · Includes 24/7 emergency phone & SLA fields',
              desc: 'Standardized vendor sheet for bulk-importing approved FM contractors, insurance expiries, and contract renewal dates.',
              onXlsx: () =>
                void runAction(
                  'dl-con-xlsx',
                  () => downloadContractorsTemplate('xlsx'),
                  'Downloaded Contractors Excel template (.xlsx)'
                ),
              onCsv: () =>
                void runAction(
                  'dl-con-csv',
                  () => downloadContractorsTemplate('csv'),
                  'Downloaded Contractors CSV template (.csv)'
                ),
            },
          ].map((tpl) => (
            <div
              key={tpl.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{tpl.title}</h3>
                <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400 mt-0.5">
                  {tpl.meta}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  {tpl.desc}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={tpl.onXlsx}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={tpl.onCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>CSV (.csv)</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
