import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Flag,
  History,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import type { AssetAuditReviewStatus, AssetItem, CalloutRecord } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  AUDIT_REVIEW_STATUS_OPTIONS,
  AssetAuditSummary,
  AuditSortMode,
  AuditTimeWindow,
  AuditWorkTypeFocus,
  buildBuildingProblemHotspots,
  buildMaintenanceAuditSummaries,
  exportAuditTrailCsv,
  sortAuditSummaries,
} from '../../utils/maintenanceAuditTrail';
import { AssetAuditTimelineDrawer } from './AssetAuditTimelineDrawer';

interface MaintenanceAuditTrailViewProps {
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  activeCompanyName: string;
  onUpdateAssetReview: (asset: AssetItem, status: AssetAuditReviewStatus, note: string) => void;
  onLogCalloutForAsset: (asset: AssetItem) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
}

type ReviewFilterOption =
  | 'all'
  | 'problem_high'
  | 'flagged_active'
  | AssetAuditReviewStatus;

const TIME_WINDOW_OPTIONS: Array<{ value: AuditTimeWindow; label: string }> = [
  { value: 'all', label: 'All Time' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: '365d', label: 'Last 12 Months' },
];

const WORK_TYPE_TABS: Array<{ value: AuditWorkTypeFocus; label: string }> = [
  { value: 'all', label: 'All Work' },
  { value: 'faults', label: 'Faults Only' },
  { value: 'callouts', label: 'Callouts' },
  { value: 'reactives', label: 'Reactives' },
  { value: 'ppm', label: 'PPM Logs' },
];

function getSeverityTextClass(band: AssetAuditSummary['severityBand']): string {
  switch (band) {
    case 'Critical':
      return 'text-red-700 dark:text-rose-400';
    case 'High':
      return 'text-amber-700 dark:text-amber-400';
    case 'Elevated':
      return 'text-blue-700 dark:text-blue-400';
    default:
      return 'text-emerald-700 dark:text-emerald-400';
  }
}

function getSeverityGaugeClass(band: AssetAuditSummary['severityBand']): string {
  switch (band) {
    case 'Critical':
      return 'bg-red-600 dark:bg-rose-500';
    case 'High':
      return 'bg-amber-500 dark:bg-amber-400';
    case 'Elevated':
      return 'bg-blue-600 dark:bg-blue-500';
    default:
      return 'bg-emerald-600 dark:bg-emerald-500';
  }
}

function getReviewSelectToneClass(status: AssetAuditReviewStatus): string {
  switch (status) {
    case 'replace_planned':
      return 'border-red-300 dark:border-rose-800 bg-red-50/70 dark:bg-rose-950/50 text-red-800 dark:text-rose-300';
    case 'under_review':
      return 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300';
    case 'watchlist':
      return 'border-orange-300 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/50 text-orange-800 dark:text-orange-300';
    case 'resolved':
      return 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300';
    default:
      return 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300';
  }
}

interface HotspotChartDatum {
  asset: AssetItem;
  assetId: string;
  assetCode: string;
  assetName: string;
  building: string;
  callouts: number;
  reactives: number;
  ppmLogs: number;
  totalWork: number;
  openFaultCount: number;
  problemScore: number;
  severityBand: AssetAuditSummary['severityBand'];
}

export const MaintenanceAuditTrailView: React.FC<MaintenanceAuditTrailViewProps> = ({
  assets,
  callouts,
  reactiveJobs,
  activeCompanyName,
  onUpdateAssetReview,
  onLogCalloutForAsset,
  onOpenAssetPassport,
  onOpenCalloutDetail,
}) => {
  const [timeWindow, setTimeWindow] = useState<AuditTimeWindow>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('all');
  const [selectedSystem, setSelectedSystem] = useState<string>('all');
  const [workTypeFocus, setWorkTypeFocus] = useState<AuditWorkTypeFocus>('all');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilterOption>('all');
  const [sortMode, setSortMode] = useState<AuditSortMode>('problem_score');
  const [includeZeroWork, setIncludeZeroWork] = useState<boolean>(false);
  const [visibleLimit, setVisibleLimit] = useState<number>(30);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const totalPhysicalAssets = useMemo(
    () => assets.filter((a) => !a.isVirtualParent).length,
    [assets]
  );

  // Full aggregated summaries for the active time window
  const baseSummaries = useMemo(
    () =>
      buildMaintenanceAuditSummaries({
        assets,
        callouts,
        reactiveJobs,
        timeWindow,
        includeZeroWork,
      }),
    [assets, callouts, reactiveJobs, timeWindow, includeZeroWork]
  );

  // Summaries strictly with work done (used for KPIs & Building Hotspots)
  const workedSummaries = useMemo(
    () => baseSummaries.filter((s) => s.totalWorkCount > 0),
    [baseSummaries]
  );

  // Distinct filter options
  const buildingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of baseSummaries) {
      const b = (s.asset.building || '').trim();
      if (b) set.add(b);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [baseSummaries]);

  const systemOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of baseSummaries) {
      const sys = (s.asset.assetSystem || '').trim();
      if (sys) set.add(sys);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [baseSummaries]);

  // Estate-wide KPIs
  const kpis = useMemo(() => {
    let totalWork = 0;
    let totalCallouts = 0;
    let totalReactives = 0;
    let totalPpms = 0;
    let problemAssets = 0;
    let criticalAssets = 0;
    let openFaults = 0;
    let watchlistCount = 0;
    let underReviewCount = 0;
    let replacePlannedCount = 0;

    for (const s of workedSummaries) {
      totalWork += s.totalWorkCount;
      totalCallouts += s.calloutCount;
      totalReactives += s.reactiveCount;
      totalPpms += s.ppmLogCount;
      openFaults += s.openFaultCount;
      if (s.problemScore >= 40) problemAssets += 1;
      if (s.problemScore >= 65) criticalAssets += 1;
      if (s.reviewStatus === 'watchlist') watchlistCount += 1;
      else if (s.reviewStatus === 'under_review') underReviewCount += 1;
      else if (s.reviewStatus === 'replace_planned') replacePlannedCount += 1;
    }

    const flaggedTotal = watchlistCount + underReviewCount + replacePlannedCount;
    const coveragePct =
      totalPhysicalAssets > 0
        ? Math.round((workedSummaries.length / totalPhysicalAssets) * 100)
        : 0;

    return {
      assetsWithWork: workedSummaries.length,
      coveragePct,
      totalWork,
      totalCallouts,
      totalReactives,
      totalPpms,
      problemAssets,
      criticalAssets,
      openFaults,
      flaggedTotal,
      watchlistCount,
      underReviewCount,
      replacePlannedCount,
    };
  }, [workedSummaries, totalPhysicalAssets]);

  // Building problem hotspots
  const buildingHotspots = useMemo(
    () => buildBuildingProblemHotspots(workedSummaries).slice(0, 6),
    [workedSummaries]
  );

  // Filtered + Sorted summaries for Table & CSV export
  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = baseSummaries.filter((s) => {
      if (selectedBuilding !== 'all' && (s.asset.building || '').trim() !== selectedBuilding) {
        return false;
      }
      if (selectedSystem !== 'all' && (s.asset.assetSystem || '').trim() !== selectedSystem) {
        return false;
      }
      if (workTypeFocus === 'faults' && s.faultCount === 0) return false;
      if (workTypeFocus === 'callouts' && s.calloutCount === 0) return false;
      if (workTypeFocus === 'reactives' && s.reactiveCount === 0) return false;
      if (workTypeFocus === 'ppm' && s.ppmLogCount === 0) return false;

      if (reviewFilter === 'problem_high' && s.problemScore < 40) return false;
      if (
        reviewFilter === 'flagged_active' &&
        s.reviewStatus !== 'watchlist' &&
        s.reviewStatus !== 'under_review' &&
        s.reviewStatus !== 'replace_planned'
      ) {
        return false;
      }
      if (
        reviewFilter !== 'all' &&
        reviewFilter !== 'problem_high' &&
        reviewFilter !== 'flagged_active' &&
        s.reviewStatus !== reviewFilter
      ) {
        return false;
      }

      if (q) {
        const haystack = [
          s.asset.assetCode,
          s.asset.assetDescription,
          s.asset.building,
          s.asset.location,
          s.asset.assetSystem,
          s.asset.assignedTo,
          s.reviewNote,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return sortAuditSummaries(filtered, sortMode);
  }, [
    baseSummaries,
    searchQuery,
    selectedBuilding,
    selectedSystem,
    workTypeFocus,
    reviewFilter,
    sortMode,
  ]);

  // Top 10 Hotspot Chart Data (reflects current filters & ranking mode)
  const hotspotChartData: HotspotChartDatum[] = useMemo(() => {
    return filteredSummaries
      .filter((s) => s.totalWorkCount > 0)
      .slice(0, 10)
      .map((s) => ({
        asset: s.asset,
        assetId: s.asset.id,
        assetCode: s.asset.assetCode,
        assetName: (s.asset.assetDescription || '').trim() || s.asset.assetCode,
        building: s.asset.building || 'Unassigned',
        callouts: s.calloutCount,
        reactives: s.reactiveCount,
        ppmLogs: s.ppmLogCount,
        totalWork: s.totalWorkCount,
        openFaultCount: s.openFaultCount,
        problemScore: s.problemScore,
        severityBand: s.severityBand,
      }));
  }, [filteredSummaries]);

  const maxHotspotWork = useMemo(() => {
    return Math.max(1, ...hotspotChartData.map((d) => d.totalWork));
  }, [hotspotChartData]);

  const maxBuildingWork = useMemo(() => {
    return Math.max(1, ...buildingHotspots.map((b) => b.totalWork));
  }, [buildingHotspots]);

  const selectedSummary = useMemo(() => {
    if (!selectedAssetId) return null;
    return baseSummaries.find((s) => s.asset.id === selectedAssetId) || null;
  }, [baseSummaries, selectedAssetId]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedBuilding !== 'all' ||
    selectedSystem !== 'all' ||
    workTypeFocus !== 'all' ||
    reviewFilter !== 'all' ||
    includeZeroWork;

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedBuilding('all');
    setSelectedSystem('all');
    setWorkTypeFocus('all');
    setReviewFilter('all');
    setIncludeZeroWork(false);
    setVisibleLimit(30);
  };

  const handleExportCsv = () => {
    exportAuditTrailCsv(filteredSummaries, activeCompanyName, timeWindow);
    setExportToast(`Exported ${filteredSummaries.length} audited asset record${filteredSummaries.length === 1 ? '' : 's'} to CSV`);
    window.setTimeout(() => setExportToast(null), 2800);
  };

  const visibleRows = filteredSummaries.slice(0, visibleLimit);

  return (
    <section id="maintenance-audit-trail-view" className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Maintenance &amp; Callout Audit Trail
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeCompanyName}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {workedSummaries.length} of {totalPhysicalAssets} physical assets with work logged
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unified work ledger combining Contractor Callouts, In-House Reactives, and PPM Maintenance Logs to pinpoint repeat-fault problem assets and manage capital review flags.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {/* Time Window Selector */}
            <div
              id="audit-time-window-tabs"
              className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              {TIME_WINDOW_OPTIONS.map((opt) => {
                const isActive = timeWindow === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTimeWindow(opt.value)}
                    className={`px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              id="audit-export-csv-btn"
              type="button"
              onClick={handleExportCsv}
              disabled={filteredSummaries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-lg transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({filteredSummaries.length})</span>
            </button>
          </div>
        </div>

        {exportToast && (
          <div
            role="status"
            className="mt-3 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2"
          >
            <span>{exportToast}</span>
            <button
              type="button"
              onClick={() => setExportToast(null)}
              className="text-emerald-600 dark:text-emerald-400 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Assets With Work
            </span>
            <History className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {kpis.assetsWithWork}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {kpis.coveragePct}% of estate
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Physical assets with ≥1 logged event
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Work Events
            </span>
            <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {kpis.totalWork}
            </span>
            {kpis.openFaults > 0 && (
              <span className="text-xs font-mono tabular-nums font-semibold text-red-700 dark:text-rose-400">
                {kpis.openFaults} open
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span className="text-red-700 dark:text-rose-400 font-medium">{kpis.totalCallouts} Callouts</span>
            <span>·</span>
            <span className="text-amber-700 dark:text-amber-400 font-medium">{kpis.totalReactives} Reactives</span>
            <span>·</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">{kpis.totalPpms} PPM</span>
          </div>
        </div>

        <button
          id="audit-kpi-problem-assets-btn"
          type="button"
          onClick={() =>
            setReviewFilter((prev) => (prev === 'problem_high' ? 'all' : 'problem_high'))
          }
          className={`text-left rounded-xl p-4 border transition cursor-pointer ${
            reviewFilter === 'problem_high'
              ? 'bg-red-50/70 dark:bg-rose-950/40 border-red-400 dark:border-rose-700'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-red-300 dark:hover:border-rose-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Problem Assets (≥40)
            </span>
            <ShieldAlert className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-rose-400">
              {kpis.problemAssets}
            </span>
            {kpis.criticalAssets > 0 && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {kpis.criticalAssets} critical
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {reviewFilter === 'problem_high' ? 'Filter active — click to clear' : 'Click to isolate high-fault plant'}
          </div>
        </button>

        <button
          id="audit-kpi-flagged-review-btn"
          type="button"
          onClick={() =>
            setReviewFilter((prev) => (prev === 'flagged_active' ? 'all' : 'flagged_active'))
          }
          className={`text-left rounded-xl p-4 border transition cursor-pointer ${
            reviewFilter === 'flagged_active'
              ? 'bg-orange-50/70 dark:bg-orange-950/40 border-orange-400 dark:border-orange-700'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Flagged For Review
            </span>
            <Flag className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {kpis.flaggedTotal}
            </span>
            {kpis.replacePlannedCount > 0 && (
              <span className="text-xs font-mono tabular-nums font-semibold text-red-700 dark:text-rose-400">
                {kpis.replacePlannedCount} replace
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {kpis.watchlistCount} Watch · {kpis.underReviewCount} Review · {kpis.replacePlannedCount} Replace
          </div>
        </button>
      </div>

      {/* Visual Hotspot Analytics Row (Top 10 Stacked Chart + Building Fault Hotspots) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Top 10 Highest-Work / Problem Assets Chart */}
        <div
          id="audit-hotspot-chart-card"
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Top 10 Highest-Work Problem Assets
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Listed by asset name and stacked by work stream — click any asset or bar to open the asset.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                Callouts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                Reactives
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                PPM Logs
              </span>
            </div>
          </div>

          {hotspotChartData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No work records match the current filter criteria
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Expand the time window or reset filters to visualize asset work hotspots.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {hotspotChartData.map((d, index) => {
                const calloutPct = (d.callouts / maxHotspotWork) * 100;
                const reactivePct = (d.reactives / maxHotspotWork) * 100;
                const ppmPct = (d.ppmLogs / maxHotspotWork) * 100;

                return (
                  <div
                    key={d.assetId}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenAssetPassport(d.asset)}
                      title={`Open asset: ${d.assetName} (${d.assetCode}) — ${d.callouts} callouts, ${d.reactives} reactives, ${d.ppmLogs} PPM logs`}
                      className="flex-1 min-w-0 text-left px-2.5 py-2 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-l-lg"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono tabular-nums font-bold text-slate-400 dark:text-slate-500 w-5 shrink-0">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 group-hover:underline truncate">
                            {d.assetName}
                          </span>
                          <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
                        </div>

                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {d.totalWork}
                          </span>
                          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 text-[10px]">
                            {d.callouts}C · {d.reactives}R · {d.ppmLogs}P
                          </span>
                          <span className={`font-semibold text-[10px] ${getSeverityTextClass(d.severityBand)}`}>
                            {d.problemScore}/100
                          </span>
                        </div>
                      </div>

                      <div className="mt-1.5 pl-7 flex items-center gap-2.5">
                        <div className="h-2 flex-1 rounded-full bg-slate-200/75 dark:bg-slate-800 overflow-hidden flex">
                          {calloutPct > 0 && (
                            <div
                              className="h-full bg-red-600 dark:bg-rose-500"
                              style={{ width: `${calloutPct}%` }}
                            />
                          )}
                          {reactivePct > 0 && (
                            <div
                              className="h-full bg-amber-500 dark:bg-amber-400"
                              style={{ width: `${reactivePct}%` }}
                            />
                          )}
                          {ppmPct > 0 && (
                            <div
                              className="h-full bg-emerald-600 dark:bg-emerald-500"
                              style={{ width: `${ppmPct}%` }}
                            />
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[160px] shrink-0">
                          <span className="font-mono">{d.assetCode}</span> · {d.building}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedAssetId(d.assetId)}
                      title={`Inspect work timeline for ${d.assetName}`}
                      aria-label={`Inspect work timeline for ${d.assetName}`}
                      className="mr-1.5 p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition cursor-pointer shrink-0"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Building Fault Hotspots & Review Triage Breakdown */}
        <div
          id="audit-building-hotspots-card"
          className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  <span>Building Fault Concentration</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any building row to filter the audit trail below.
                </p>
              </div>
              {selectedBuilding !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedBuilding('all')}
                  className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Clear building
                </button>
              )}
            </div>

            {buildingHotspots.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No building work activity in this time window.
              </div>
            ) : (
              <div className="space-y-2.5">
                {buildingHotspots.map((b) => {
                  const isSelected = selectedBuilding === b.building;
                  const calloutPct = (b.callouts / maxBuildingWork) * 100;
                  const reactivePct = (b.reactives / maxBuildingWork) * 100;
                  const ppmPct = (b.ppmLogs / maxBuildingWork) * 100;

                  return (
                    <button
                      key={b.building}
                      type="button"
                      onClick={() =>
                        setSelectedBuilding((prev) => (prev === b.building ? 'all' : b.building))
                      }
                      className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700'
                          : 'bg-slate-50/60 dark:bg-slate-950/30 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {b.building}
                        </span>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0">
                          <span className="text-red-700 dark:text-rose-400 font-semibold">
                            {b.faults} fault{b.faults === 1 ? '' : 's'}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {b.totalWork} total
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 h-2 w-full rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden flex">
                        {calloutPct > 0 && (
                          <div
                            className="h-full bg-red-600 dark:bg-rose-500"
                            style={{ width: `${calloutPct}%` }}
                          />
                        )}
                        {reactivePct > 0 && (
                          <div
                            className="h-full bg-amber-500 dark:bg-amber-400"
                            style={{ width: `${reactivePct}%` }}
                          />
                        )}
                        {ppmPct > 0 && (
                          <div
                            className="h-full bg-emerald-600 dark:bg-emerald-500"
                            style={{ width: `${ppmPct}%` }}
                          />
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>
                          {b.callouts}C · {b.reactives}R · {b.ppmLogs}P
                        </span>
                        {b.problemAssetsCount > 0 && (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            {b.problemAssetsCount} problem asset{b.problemAssetsCount === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Review Triage Filter Strip */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Quick Filter by Review Flag
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setReviewFilter((prev) => (prev === 'watchlist' ? 'all' : 'watchlist'))
                }
                className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                  reviewFilter === 'watchlist'
                    ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-400 dark:border-orange-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-[10px] font-semibold text-orange-700 dark:text-orange-400 uppercase tracking-wider">
                  Watchlist
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {kpis.watchlistCount}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setReviewFilter((prev) => (prev === 'under_review' ? 'all' : 'under_review'))
                }
                className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                  reviewFilter === 'under_review'
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  Under Review
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {kpis.underReviewCount}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setReviewFilter((prev) => (prev === 'replace_planned' ? 'all' : 'replace_planned'))
                }
                className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                  reviewFilter === 'replace_planned'
                    ? 'bg-red-50 dark:bg-rose-950/50 border-red-400 dark:border-rose-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-[10px] font-semibold text-red-700 dark:text-rose-400 uppercase tracking-wider">
                  Replace
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {kpis.replacePlannedCount}
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Ranking Bar */}
      <div
        id="audit-filter-bar"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="audit-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search asset code, plant description, building, system, or review note..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="audit-building-filter"
              aria-label="Filter by Building"
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="all">All Buildings</option>
              {buildingOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              id="audit-system-filter"
              aria-label="Filter by System"
              value={selectedSystem}
              onChange={(e) => setSelectedSystem(e.target.value)}
              className="px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 cursor-pointer max-w-[190px]"
            >
              <option value="all">All Systems</option>
              {systemOptions.map((sys) => (
                <option key={sys} value={sys}>
                  {sys}
                </option>
              ))}
            </select>

            <select
              id="audit-review-filter"
              aria-label="Filter by Review Status"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value as ReviewFilterOption)}
              className="px-2.5 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="all">All Review Statuses</option>
              <option value="problem_high">Problem Assets (Score ≥ 40)</option>
              <option value="flagged_active">All Active Flags (Watch / Review / Replace)</option>
              <option value="watchlist">Watchlist</option>
              <option value="under_review">Under Review</option>
              <option value="replace_planned">Replace Planned</option>
              <option value="resolved">Resolved</option>
              <option value="none">Unflagged</option>
            </select>

            <select
              id="audit-sort-select"
              aria-label="Rank Assets By"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as AuditSortMode)}
              className="px-2.5 py-2 text-xs font-semibold bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              <option value="problem_score">Rank: Problem Score</option>
              <option value="total_work">Rank: Highest Total Work</option>
              <option value="faults_only">Rank: Most Faults (Callouts + Reactives)</option>
              <option value="most_recent">Rank: Most Recent Work</option>
            </select>
          </div>
        </div>

        {/* Second row: Work-Type Tabs + Zero-Work toggle + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            {WORK_TYPE_TABS.map((tab) => {
              const isActive = workTypeFocus === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setWorkTypeFocus(tab.value)}
                  className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeZeroWork}
                onChange={(e) => setIncludeZeroWork(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <span>Include zero-work assets</span>
            </label>

            <span className="text-slate-400 dark:text-slate-500 font-mono tabular-nums">
              Showing {visibleRows.length} of {filteredSummaries.length}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Ranked Audit Table */}
      <div
        id="audit-ranked-table-card"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        {filteredSummaries.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <ClipboardCheck className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No assets match your audit trail filters
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Try switching the time window to All Time, clearing the building or review filter, or enabling &ldquo;Include zero-work assets&rdquo;.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-950 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-4 pr-2 w-12">Rank</th>
                    <th className="py-2.5 px-3 min-w-[240px]">Asset &amp; Location</th>
                    <th className="py-2.5 px-3 min-w-[180px]">Work Mix (C / R / PPM)</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Total</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Problem Score</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Last Work</th>
                    <th className="py-2.5 px-3 min-w-[155px]">Review Status</th>
                    <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {visibleRows.map((item, idx) => {
                    const total = Math.max(1, item.totalWorkCount);
                    const cPct = (item.calloutCount / total) * 100;
                    const rPct = (item.reactiveCount / total) * 100;
                    const pPct = (item.ppmLogCount / total) * 100;

                    return (
                      <tr
                        key={item.asset.id}
                        className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        {/* Rank */}
                        <td className="py-3 pl-4 pr-2 font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 align-top">
                          #{idx + 1}
                        </td>

                        {/* Asset & Location */}
                        <td className="py-3 px-3 align-top">
                          <button
                            type="button"
                            onClick={() => setSelectedAssetId(item.asset.id)}
                            className="text-left group cursor-pointer block max-w-md"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                                {item.asset.assetCode}
                              </span>
                              {item.openFaultCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-rose-400">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span className="font-mono tabular-nums">
                                    {item.openFaultCount} open
                                  </span>
                                </span>
                              )}
                            </div>
                            <div className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1 mt-0.5">
                              {item.asset.assetDescription}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {item.asset.building || 'Unassigned'} · {item.asset.assetSystem} · {item.asset.sfg20Tier}
                            </div>
                          </button>
                        </td>

                        {/* Work Mix Visual Bar */}
                        <td className="py-3 px-3 align-top">
                          {item.totalWorkCount === 0 ? (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              No work logged
                            </span>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                                {cPct > 0 && (
                                  <div
                                    className="h-full bg-red-600 dark:bg-rose-500"
                                    style={{ width: `${cPct}%` }}
                                    title={`${item.calloutCount} Contractor Callouts`}
                                  />
                                )}
                                {rPct > 0 && (
                                  <div
                                    className="h-full bg-amber-500 dark:bg-amber-400"
                                    style={{ width: `${rPct}%` }}
                                    title={`${item.reactiveCount} In-House Reactives`}
                                  />
                                )}
                                {pPct > 0 && (
                                  <div
                                    className="h-full bg-emerald-600 dark:bg-emerald-500"
                                    style={{ width: `${pPct}%` }}
                                    title={`${item.ppmLogCount} PPM Maintenance Logs`}
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-2 font-mono tabular-nums text-[11px]">
                                <span
                                  className={
                                    item.calloutCount > 0
                                      ? 'text-red-700 dark:text-rose-400 font-semibold'
                                      : 'text-slate-400 dark:text-slate-600'
                                  }
                                >
                                  {item.calloutCount}C
                                </span>
                                <span className="text-slate-300 dark:text-slate-700">·</span>
                                <span
                                  className={
                                    item.reactiveCount > 0
                                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                      : 'text-slate-400 dark:text-slate-600'
                                  }
                                >
                                  {item.reactiveCount}R
                                </span>
                                <span className="text-slate-300 dark:text-slate-700">·</span>
                                <span
                                  className={
                                    item.ppmLogCount > 0
                                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                      : 'text-slate-400 dark:text-slate-600'
                                  }
                                >
                                  {item.ppmLogCount}P
                                </span>
                              </div>
                            </div>
                          )}
                        </td>

                        {/* Total */}
                        <td className="py-3 px-3 text-right align-top">
                          <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white text-sm">
                            {item.totalWorkCount}
                          </div>
                          {item.faultCount > 0 && (
                            <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {item.faultCount} fault{item.faultCount === 1 ? '' : 's'}
                            </div>
                          )}
                        </td>

                        {/* Problem Score */}
                        <td className="py-3 px-3 align-top">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                              {item.problemScore}
                            </span>
                            <span className={`text-[11px] font-semibold ${getSeverityTextClass(item.severityBand)}`}>
                              {item.severityBand}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getSeverityGaugeClass(item.severityBand)}`}
                              style={{ width: `${Math.max(item.problemScore > 0 ? 6 : 0, item.problemScore)}%` }}
                            />
                          </div>
                        </td>

                        {/* Last Work */}
                        <td className="py-3 px-3 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap align-top">
                          {item.lastWorkDisplay}
                        </td>

                        {/* Inline Review Status Selector */}
                        <td className="py-3 px-3 align-top">
                          <select
                            aria-label={`Review status for ${item.asset.assetCode}`}
                            value={item.reviewStatus}
                            onChange={(e) =>
                              onUpdateAssetReview(
                                item.asset,
                                e.target.value as AssetAuditReviewStatus,
                                item.reviewNote
                              )
                            }
                            className={`w-full px-2 py-1 text-[11px] font-semibold rounded-md border transition cursor-pointer focus:outline-none ${getReviewSelectToneClass(
                              item.reviewStatus
                            )}`}
                          >
                            {AUDIT_REVIEW_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {item.reviewNote && (
                            <p
                              className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-[180px]"
                              title={item.reviewNote}
                            >
                              {item.reviewNote}
                            </p>
                          )}
                        </td>

                        {/* Quick Actions */}
                        <td className="py-3 pl-3 pr-4 text-right align-top whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedAssetId(item.asset.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition cursor-pointer"
                              title={`Inspect full work timeline and review notes for ${item.asset.assetCode}`}
                            >
                              <History className="w-3 h-3" />
                              <span>Timeline</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onLogCalloutForAsset(item.asset)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-md transition cursor-pointer"
                              title={`Log new contractor callout for ${item.asset.assetCode}`}
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span className="hidden sm:inline">Callout</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenAssetPassport(item.asset)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer"
                              title={`Open full Asset Passport for ${item.asset.assetCode}`}
                              aria-label={`Open Asset Passport for ${item.asset.assetCode}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredSummaries.length > visibleLimit && (
              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Showing {visibleRows.length} of {filteredSummaries.length} audited assets
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 30)}
                    className="px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    Show 30 More
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredSummaries.length)}
                    className="px-3 py-1.5 font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Show All ({filteredSummaries.length})
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Slide-out Unified Timeline & Review Management Drawer */}
      <AssetAuditTimelineDrawer
        summary={selectedSummary}
        onClose={() => setSelectedAssetId(null)}
        onSaveReview={onUpdateAssetReview}
        onLogCalloutForAsset={onLogCalloutForAsset}
        onOpenAssetPassport={onOpenAssetPassport}
        onOpenCalloutDetail={onOpenCalloutDetail}
      />
    </section>
  );
};
