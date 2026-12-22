import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  AlertTriangle,
  Crosshair,
  ExternalLink,
  Flag,
  History,
  PhoneCall,
  Wrench,
} from 'lucide-react';
import type { AssetAuditReviewStatus, AssetItem } from '../../types';
import {
  AssetAuditSummary,
  AssetFocusInsight,
  formatDurationCompact,
  getAssetFocusInsight,
} from '../../utils/maintenanceAuditTrail';

export type FaultChartRankingMode = 'combined' | 'callouts' | 'reactives';

interface AuditFaultAnalyticsChartsProps {
  summaries: AssetAuditSummary[];
  onInspectTimeline: (assetId: string) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onUpdateAssetReview: (asset: AssetItem, status: AssetAuditReviewStatus, note: string) => void;
  onIsolateIssueAssets: () => void;
  isIssueFilterActive: boolean;
}

interface BarChartRow {
  assetId: string;
  assetCode: string;
  axisLabel: string;
  assetName: string;
  building: string;
  system: string;
  callouts: number;
  reactives: number;
  faultTotal: number;
  openFaults: number;
  emergencyCount: number;
  reactiveDurationLabel: string;
  problemScore: number;
  severityBand: AssetAuditSummary['severityBand'];
  focus: AssetFocusInsight;
  asset: AssetItem;
}

interface ScatterDatum {
  assetId: string;
  assetCode: string;
  assetName: string;
  building: string;
  system: string;
  x: number; // In-house reactive jobs (with subtle overlap jitter)
  y: number; // Contractor callouts (with subtle overlap jitter)
  rawReactives: number; // Exact integer in-house jobs
  rawCallouts: number; // Exact integer contractor callouts
  z: number; // Bubble weight (problem score)
  faultTotal: number;
  openFaults: number;
  emergencyCount: number;
  problemScore: number;
  tier: AssetFocusInsight['tier'];
  primaryDriver: string;
  actionSummary: string;
  reviewStatus: AssetAuditReviewStatus;
  asset: AssetItem;
}

const CHART_MODE_TABS: Array<{ value: FaultChartRankingMode; label: string }> = [
  { value: 'combined', label: 'Combined Faults' },
  { value: 'callouts', label: 'Most Callouts' },
  { value: 'reactives', label: 'Most In-House Jobs' },
];

function getTierColor(tier: AssetFocusInsight['tier']): string {
  switch (tier) {
    case 'Immediate Focus':
      return '#DC2626';
    case 'High Priority':
      return '#D97706';
    default:
      return '#2563EB';
  }
}

function getTierTextClass(tier: AssetFocusInsight['tier']): string {
  switch (tier) {
    case 'Immediate Focus':
      return 'text-red-700 dark:text-rose-400';
    case 'High Priority':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-blue-700 dark:text-blue-400';
  }
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

function formatAxisAssetLabel(code: string, name: string): string {
  const cleanCode = (code || '').trim();
  const cleanName = (name || '').trim();
  if (!cleanName || cleanName.toLowerCase() === cleanCode.toLowerCase()) {
    return truncateLabel(cleanCode || 'Asset', 24);
  }
  const shortName = truncateLabel(cleanName, 16);
  return `${truncateLabel(cleanCode, 10)} · ${shortName}`;
}

interface CustomBarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: BarChartRow }>;
}

const FaultBarTooltip: React.FC<CustomBarTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 max-w-[300px] text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono font-bold text-slate-900 dark:text-white">
            {row.assetCode}
          </div>
          <div className="font-medium text-slate-700 dark:text-slate-200 line-clamp-2 mt-0.5">
            {row.assetName}
          </div>
        </div>
        <span className={`font-mono tabular-nums font-bold shrink-0 ${getTierTextClass(row.focus.tier)}`}>
          {row.problemScore}/100
        </span>
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
        {row.building} · {row.system}
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-sans">
            <span className="w-2 h-2 rounded-xs bg-red-600 inline-block" />
            Contractor Callouts
          </span>
          <span className="font-bold text-red-700 dark:text-rose-400">{row.callouts}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-sans">
            <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
            In-House Jobs
          </span>
          <span className="font-bold text-amber-700 dark:text-amber-400">
            {row.reactives}
            {row.reactiveDurationLabel !== '0m' ? ` (${row.reactiveDurationLabel})` : ''}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-700 dark:text-slate-200 font-sans font-semibold">Total Faults</span>
          <span className="font-bold text-slate-900 dark:text-white">
            {row.faultTotal}
            {row.openFaults > 0 ? ` (${row.openFaults} open)` : ''}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className={`text-[11px] font-semibold ${getTierTextClass(row.focus.tier)}`}>
          {row.focus.tier} · {row.focus.primaryDriver}
        </div>
        <div className="text-[11px] text-blue-700 dark:text-blue-400 font-medium mt-0.5">
          Click asset or bar to open asset
        </div>
      </div>
    </div>
  );
};

interface ClickableAssetYAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string; index?: number };
  rows: BarChartRow[];
  onSelectAsset: (asset: AssetItem) => void;
}

const ClickableAssetYAxisTick: React.FC<ClickableAssetYAxisTickProps> = ({
  x = 0,
  y = 0,
  payload,
  rows,
  onSelectAsset,
}) => {
  const label = payload?.value || '';
  const matchedRow =
    (typeof payload?.index === 'number' ? rows[payload.index] : undefined) ||
    rows.find((r) => r.axisLabel === label);

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-6}
        y={0}
        dy={4}
        textAnchor="end"
        role="button"
        tabIndex={matchedRow ? 0 : -1}
        aria-label={matchedRow ? `Open asset ${matchedRow.assetName} (${matchedRow.assetCode})` : label}
        onClick={(e) => {
          e.stopPropagation();
          if (matchedRow) onSelectAsset(matchedRow.asset);
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && matchedRow) {
            e.preventDefault();
            onSelectAsset(matchedRow.asset);
          }
        }}
        className="fill-slate-700 dark:fill-slate-300 hover:fill-blue-700 dark:hover:fill-blue-400 hover:underline cursor-pointer transition-colors text-[11px] font-medium outline-none"
      >
        <title>
          {matchedRow
            ? `Open ${matchedRow.assetName} (${matchedRow.assetCode}) — ${matchedRow.callouts} callouts, ${matchedRow.reactives} in-house jobs`
            : label}
        </title>
        {label}
      </text>
    </g>
  );
};

interface CustomScatterTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ScatterDatum }>;
}

const FocusMatrixTooltip: React.FC<CustomScatterTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 max-w-[290px] text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono font-bold text-slate-900 dark:text-white">{pt.assetCode}</div>
          <div className="font-medium text-slate-700 dark:text-slate-200 line-clamp-2 mt-0.5">
            {pt.assetName}
          </div>
        </div>
        <span className={`font-semibold text-[11px] shrink-0 ${getTierTextClass(pt.tier)}`}>
          {pt.tier}
        </span>
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
        {pt.building} · {pt.system}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
        <div>
          <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Callouts</div>
          <div className="text-sm font-bold text-red-700 dark:text-rose-400">{pt.rawCallouts}</div>
        </div>
        <div>
          <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">In-House</div>
          <div className="text-sm font-bold text-amber-700 dark:text-amber-400">{pt.rawReactives}</div>
        </div>
        <div>
          <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Score</div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">{pt.problemScore}</div>
        </div>
      </div>

      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
        <div className="font-semibold text-slate-800 dark:text-slate-100">{pt.primaryDriver}</div>
        <div className="text-slate-500 dark:text-slate-400 mt-0.5">{pt.actionSummary}</div>
        <div className="text-blue-700 dark:text-blue-400 mt-1 font-medium">
          Click point to inspect timeline
        </div>
      </div>
    </div>
  );
};

export const AuditFaultAnalyticsCharts: React.FC<AuditFaultAnalyticsChartsProps> = ({
  summaries,
  onInspectTimeline,
  onOpenAssetPassport,
  onUpdateAssetReview,
  onIsolateIssueAssets,
  isIssueFilterActive,
}) => {
  const [rankingMode, setRankingMode] = useState<FaultChartRankingMode>('combined');
  const [showTopCount, setShowTopCount] = useState<10 | 15>(10);

  // Isolate assets that actually have Callouts or In-House Reactive Jobs
  const faultedSummaries = useMemo(
    () => summaries.filter((s) => s.calloutCount > 0 || s.reactiveCount > 0),
    [summaries]
  );

  // Aggregate totals across current filter scope for chart context strip
  const faultTotals = useMemo(() => {
    let totalCallouts = 0;
    let totalReactives = 0;
    let immediateCount = 0;
    let highPriorityCount = 0;
    let openFaults = 0;

    for (const s of faultedSummaries) {
      totalCallouts += s.calloutCount;
      totalReactives += s.reactiveCount;
      openFaults += s.openFaultCount;
      const insight = getAssetFocusInsight(s);
      if (insight.tier === 'Immediate Focus') immediateCount += 1;
      else if (insight.tier === 'High Priority') highPriorityCount += 1;
    }

    return {
      faultedAssetCount: faultedSummaries.length,
      totalCallouts,
      totalReactives,
      totalFaults: totalCallouts + totalReactives,
      immediateCount,
      highPriorityCount,
      openFaults,
    };
  }, [faultedSummaries]);

  // Top 4 Priority Focus Assets (sorted strictly by Problem Score -> Open Faults -> Fault Count)
  const priorityFocusAssets = useMemo(() => {
    const ranked = [...faultedSummaries].sort((a, b) => {
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
      if (b.openFaultCount !== a.openFaultCount) return b.openFaultCount - a.openFaultCount;
      if (b.faultCount !== a.faultCount) return b.faultCount - a.faultCount;
      return b.calloutCount - a.calloutCount;
    });
    return ranked.slice(0, 4).map((summary) => ({
      summary,
      insight: getAssetFocusInsight(summary),
    }));
  }, [faultedSummaries]);

  // Ranked data for Horizontal Stacked Bar Chart
  const barChartData: BarChartRow[] = useMemo(() => {
    const eligible = faultedSummaries.filter((s) => {
      if (rankingMode === 'callouts') return s.calloutCount > 0;
      if (rankingMode === 'reactives') return s.reactiveCount > 0;
      return s.faultCount > 0;
    });

    const sorted = [...eligible].sort((a, b) => {
      if (rankingMode === 'callouts') {
        if (b.calloutCount !== a.calloutCount) return b.calloutCount - a.calloutCount;
        if (b.reactiveCount !== a.reactiveCount) return b.reactiveCount - a.reactiveCount;
        return b.problemScore - a.problemScore;
      }
      if (rankingMode === 'reactives') {
        if (b.reactiveCount !== a.reactiveCount) return b.reactiveCount - a.reactiveCount;
        if (b.calloutCount !== a.calloutCount) return b.calloutCount - a.calloutCount;
        return b.problemScore - a.problemScore;
      }
      if (b.faultCount !== a.faultCount) return b.faultCount - a.faultCount;
      if (b.problemScore !== a.problemScore) return b.problemScore - a.problemScore;
      return b.calloutCount - a.calloutCount;
    });

    return sorted.slice(0, showTopCount).map((s) => {
      const assetName = (s.asset.assetDescription || '').trim() || s.asset.assetCode;
      return {
        assetId: s.asset.id,
        assetCode: s.asset.assetCode,
        axisLabel: formatAxisAssetLabel(s.asset.assetCode, assetName),
        assetName,
        building: s.asset.building || 'Unassigned',
        system: s.asset.assetSystem || 'General Plant',
        callouts: s.calloutCount,
        reactives: s.reactiveCount,
        faultTotal: s.faultCount,
        openFaults: s.openFaultCount,
        emergencyCount: s.emergencyCalloutCount + s.emergencyReactiveCount,
        reactiveDurationLabel: formatDurationCompact(s.reactiveWorkSeconds),
        problemScore: s.problemScore,
        severityBand: s.severityBand,
        focus: getAssetFocusInsight(s),
        asset: s.asset,
      };
    });
  }, [faultedSummaries, rankingMode, showTopCount]);

  // Scatter Matrix data (every faulted asset, with tiny deterministic jitter when coordinates overlap)
  const scatterAnalysis = useMemo(() => {
    const coordSeen = new Map<string, number>();
    let maxX = 2;
    let maxY = 2;

    const points: ScatterDatum[] = faultedSummaries.map((s) => {
      const key = `${s.reactiveCount}:${s.calloutCount}`;
      const dupIndex = coordSeen.get(key) || 0;
      coordSeen.set(key, dupIndex + 1);

      // Gentle deterministic ring offset ONLY when multiple assets share identical integer counts
      const angle = dupIndex * 2.1;
      const offsetRadius = dupIndex === 0 ? 0 : Math.min(0.22, 0.11 + dupIndex * 0.03);
      const jitterX = dupIndex === 0 ? 0 : Number((Math.cos(angle) * offsetRadius).toFixed(2));
      const jitterY = dupIndex === 0 ? 0 : Number((Math.sin(angle) * offsetRadius).toFixed(2));

      const xVal = Math.max(0, Number((s.reactiveCount + jitterX).toFixed(2)));
      const yVal = Math.max(0, Number((s.calloutCount + jitterY).toFixed(2)));

      if (s.reactiveCount > maxX) maxX = s.reactiveCount;
      if (s.calloutCount > maxY) maxY = s.calloutCount;

      const focus = getAssetFocusInsight(s);
      return {
        assetId: s.asset.id,
        assetCode: s.asset.assetCode,
        assetName: (s.asset.assetDescription || '').trim() || s.asset.assetCode,
        building: s.asset.building || 'Unassigned',
        system: s.asset.assetSystem || 'General Plant',
        x: xVal,
        y: yVal,
        rawReactives: s.reactiveCount,
        rawCallouts: s.calloutCount,
        z: Math.max(25, s.problemScore),
        faultTotal: s.faultCount,
        openFaults: s.openFaultCount,
        emergencyCount: s.emergencyCalloutCount + s.emergencyReactiveCount,
        problemScore: s.problemScore,
        tier: focus.tier,
        primaryDriver: focus.primaryDriver,
        actionSummary: focus.actionSummary,
        reviewStatus: s.reviewStatus,
        asset: s.asset,
      };
    });

    const domainMaxX = Math.max(3, Math.ceil(maxX + 1));
    const domainMaxY = Math.max(3, Math.ceil(maxY + 1));
    const focusThresholdX = Math.max(1, Math.round(maxX * 0.45));
    const focusThresholdY = Math.max(1, Math.round(maxY * 0.45));

    return {
      points,
      domainMaxX,
      domainMaxY,
      focusThresholdX,
      focusThresholdY,
    };
  }, [faultedSummaries]);

  const barChartHeight = Math.max(280, barChartData.length * 36 + 34);

  return (
    <div id="audit-fault-analytics-section" className="space-y-4">
      {/* Priority Focus Spotlight: Top Assets Needing Immediate Attention */}
      <div
        id="audit-priority-focus-card"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Crosshair className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Priority Focus Assets — Where To Focus Attention
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked strictly by Contractor Callouts, In-House Reactive Jobs, unresolved faults, and criticality — excluding routine monthly PPMs.
              {faultTotals.faultedAssetCount > 0 && (
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 ml-1.5">
                  · {faultTotals.immediateCount} immediate focus · {faultTotals.highPriorityCount} high priority
                </span>
              )}
            </p>
          </div>

          {faultTotals.faultedAssetCount > 0 && (
            <button
              id="audit-isolate-issues-btn"
              type="button"
              onClick={onIsolateIssueAssets}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto ${
                isIssueFilterActive
                  ? 'bg-red-50 dark:bg-rose-950/50 text-red-700 dark:text-rose-300 border-red-300 dark:border-rose-700'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {isIssueFilterActive ? 'Showing Issue Assets Only' : 'Focus Table On Issue Assets'}
            </button>
          )}
        </div>

        {priorityFocusAssets.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No contractor callouts or in-house reactive jobs in this filter window
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Switch to All Time or clear active filters to view assets with repeat faults.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 pt-3.5">
            {priorityFocusAssets.map(({ summary, insight }, idx) => {
              const assetName =
                (summary.asset.assetDescription || '').trim() || summary.asset.assetCode;
              const isFlagged =
                summary.reviewStatus === 'watchlist' ||
                summary.reviewStatus === 'under_review' ||
                summary.reviewStatus === 'replace_planned';

              return (
                <div
                  key={summary.asset.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={`font-semibold ${getTierTextClass(insight.tier)}`}>
                        #{idx + 1} · {insight.tier}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {summary.problemScore}/100
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectTimeline(summary.asset.id)}
                      className="mt-1.5 text-left group cursor-pointer block w-full"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 line-clamp-1">
                        {assetName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {summary.asset.assetCode}
                        </span>
                        <span className="mx-1" aria-hidden="true">·</span>
                        <span>{summary.asset.building || 'Unassigned'}</span>
                      </div>
                    </button>

                    {/* Clean tabular fault comparison strip */}
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div>
                        <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <PhoneCall className="w-2.5 h-2.5 text-red-600 dark:text-rose-400" />
                          <span>Callouts</span>
                        </div>
                        <div className="text-sm font-bold text-red-700 dark:text-rose-400 mt-0.5">
                          {summary.calloutCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Wrench className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                          <span>In-House</span>
                        </div>
                        <div className="text-sm font-bold text-amber-700 dark:text-amber-400 mt-0.5">
                          {summary.reactiveCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5 text-slate-500 dark:text-slate-400" />
                          <span>Open</span>
                        </div>
                        <div
                          className={`text-sm font-bold mt-0.5 ${
                            summary.openFaultCount > 0
                              ? 'text-red-700 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {summary.openFaultCount}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 text-[11px] leading-snug">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {insight.primaryDriver}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {insight.actionSummary}
                      </div>
                    </div>
                  </div>

                  {/* Direct Actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectTimeline(summary.asset.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer whitespace-nowrap"
                    >
                      <History className="w-3 h-3" />
                      <span>Timeline</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAssetReview(
                            summary.asset,
                            isFlagged ? 'replace_planned' : 'under_review',
                            summary.reviewNote ||
                              `Flagged from Audit Trail Priority Focus (${summary.calloutCount} callouts, ${summary.reactiveCount} in-house jobs)`
                          )
                        }
                        title={
                          summary.reviewStatus === 'replace_planned'
                            ? 'Already flagged for replacement'
                            : isFlagged
                            ? 'Escalate to Replace Planned'
                            : 'Flag asset as Under Review'
                        }
                        disabled={summary.reviewStatus === 'replace_planned'}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-md transition cursor-pointer disabled:opacity-50 disabled:cursor-default whitespace-nowrap"
                      >
                        <Flag className="w-3 h-3" />
                        <span>
                          {summary.reviewStatus === 'replace_planned'
                            ? 'Replace'
                            : isFlagged
                            ? 'Escalate'
                            : 'Flag'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenAssetPassport(summary.asset)}
                        title={`Open full Asset Passport for ${summary.asset.assetCode}`}
                        aria-label={`Open full Asset Passport for ${summary.asset.assetCode}`}
                        className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 rounded-md transition cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Recharts Visual Analytics Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Chart 1 (7 cols): Stacked Horizontal Bar Chart — Top Assets by Callouts & In-House Jobs */}
        <div
          id="audit-callout-reactive-bar-chart-card"
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Top Assets by Callouts &amp; In-House Jobs
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Stacked fault comparison by asset — click any asset name or bar to go directly to the asset.
              </p>
            </div>

            {/* Interactive Mode Switcher */}
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium self-start shrink-0">
              {CHART_MODE_TABS.map((tab) => {
                const isActive = rankingMode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setRankingMode(tab.value)}
                    className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap ${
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
          </div>

          {/* Clean unboxed legend & scope metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-100 dark:border-slate-800 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                Contractor Callouts
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  ({faultTotals.totalCallouts})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                In-House Jobs
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  ({faultTotals.totalReactives})
                </span>
              </span>
            </div>

            {faultedSummaries.length > 10 && (
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  Showing top {Math.min(showTopCount, barChartData.length)} of {faultedSummaries.length}
                </span>
                <button
                  type="button"
                  onClick={() => setShowTopCount((prev) => (prev === 10 ? 15 : 10))}
                  className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  {showTopCount === 10 ? 'Show Top 15' : 'Show Top 10'}
                </button>
              </div>
            )}
          </div>

          {barChartData.length === 0 ? (
            <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No {rankingMode === 'callouts' ? 'contractor callouts' : rankingMode === 'reactives' ? 'in-house jobs' : 'fault records'} found for the active filters
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Try switching to Combined Faults or expanding the time window above.
              </p>
            </div>
          ) : (
            <div className="w-full" style={{ height: barChartHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barChartData}
                  layout="vertical"
                  margin={{ top: 6, right: 34, left: 6, bottom: 6 }}
                  barCategoryGap="24%"
                  style={{ cursor: 'pointer' }}
                  onClick={(state) => {
                    const chartState = state as {
                      activePayload?: Array<{ payload?: BarChartRow }>;
                      activeTooltipIndex?: number | string;
                      activeLabel?: string;
                    };
                    const fromPayload = chartState?.activePayload?.[0]?.payload;
                    const idx =
                      typeof chartState?.activeTooltipIndex === 'number'
                        ? chartState.activeTooltipIndex
                        : typeof chartState?.activeTooltipIndex === 'string' &&
                          chartState.activeTooltipIndex !== ''
                        ? Number(chartState.activeTooltipIndex)
                        : -1;
                    const fromIndex = idx >= 0 ? barChartData[idx] : undefined;
                    const fromLabel = chartState?.activeLabel
                      ? barChartData.find((r) => r.axisLabel === chartState.activeLabel)
                      : undefined;
                    const clickedRow = fromPayload || fromIndex || fromLabel;
                    if (clickedRow?.asset) {
                      onOpenAssetPassport(clickedRow.asset);
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="rgba(148, 163, 184, 0.22)"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="axisLabel"
                    width={175}
                    tick={(tickProps) => (
                      <ClickableAssetYAxisTick
                        x={Number(tickProps.x) || 0}
                        y={Number(tickProps.y) || 0}
                        payload={tickProps.payload}
                        rows={barChartData}
                        onSelectAsset={onOpenAssetPassport}
                      />
                    )}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<FaultBarTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.14)', className: 'cursor-pointer' }}
                  />

                  {rankingMode !== 'reactives' && (
                    <Bar
                      dataKey="callouts"
                      name="Contractor Callouts"
                      stackId="faults"
                      fill="#DC2626"
                      radius={rankingMode === 'callouts' ? [0, 4, 4, 0] : [0, 0, 0, 0]}
                      className="cursor-pointer"
                      maxBarSize={22}
                      onClick={(barData: unknown) => {
                        const row =
                          (barData as { payload?: BarChartRow })?.payload ||
                          (barData as BarChartRow);
                        if (row?.asset) {
                          onOpenAssetPassport(row.asset);
                        }
                      }}
                    >
                      {rankingMode === 'callouts' && (
                        <LabelList
                          dataKey="callouts"
                          position="right"
                          style={{ fontSize: 11, fontWeight: 700, fill: '#DC2626' }}
                        />
                      )}
                    </Bar>
                  )}

                  {rankingMode !== 'callouts' && (
                    <Bar
                      dataKey="reactives"
                      name="In-House Jobs"
                      stackId="faults"
                      fill="#D97706"
                      radius={[0, 4, 4, 0]}
                      className="cursor-pointer"
                      maxBarSize={22}
                      onClick={(barData: unknown) => {
                        const row =
                          (barData as { payload?: BarChartRow })?.payload ||
                          (barData as BarChartRow);
                        if (row?.asset) {
                          onOpenAssetPassport(row.asset);
                        }
                      }}
                    >
                      <LabelList
                        dataKey={rankingMode === 'reactives' ? 'reactives' : 'faultTotal'}
                        position="right"
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          fill: rankingMode === 'reactives' ? '#D97706' : '#475569',
                        }}
                      />
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 2 (5 cols): Focus Priority Matrix — Callouts vs. In-House Jobs Scatter Plot */}
        <div
          id="audit-focus-matrix-chart-card"
          className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col"
        >
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              Issue Focus Matrix (Callouts vs. In-House)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upper-right bubbles suffer both repeat contractor callouts and high in-house jobs. Bubble size reflects Problem Score.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pb-3 mb-2 border-b border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              Immediate Focus
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
              High Priority
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              Monitor
            </span>
          </div>

          {scatterAnalysis.points.length === 0 ? (
            <div className="flex-1 min-h-[280px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No fault hotspots to plot
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Assets appear here once callouts or in-house reactive jobs are logged.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-[290px] w-full flex flex-col">
              <div className="flex-1 min-h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 14, right: 16, left: -6, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.22)" />

                    {/* Highlighted upper-right Priority Focus Quadrant */}
                    <ReferenceArea
                      x1={scatterAnalysis.focusThresholdX}
                      x2={scatterAnalysis.domainMaxX}
                      y1={scatterAnalysis.focusThresholdY}
                      y2={scatterAnalysis.domainMaxY}
                      ifOverflow="extendDomain"
                      shape={(props: { x?: number; y?: number; width?: number; height?: number }) => (
                        <rect
                          x={props.x ?? 0}
                          y={props.y ?? 0}
                          width={Math.max(0, props.width ?? 0)}
                          height={Math.max(0, props.height ?? 0)}
                          fill="#DC2626"
                          fillOpacity={0.07}
                        />
                      )}
                    />
                    <ReferenceLine
                      x={scatterAnalysis.focusThresholdX}
                      stroke="rgba(220, 38, 38, 0.35)"
                      strokeDasharray="4 4"
                    />
                    <ReferenceLine
                      y={scatterAnalysis.focusThresholdY}
                      stroke="rgba(220, 38, 38, 0.35)"
                      strokeDasharray="4 4"
                    />

                    <XAxis
                      type="number"
                      dataKey="x"
                      name="In-House Jobs"
                      domain={[0, scatterAnalysis.domainMaxX]}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      tickLine={false}
                      label={{
                        value: 'In-House Jobs',
                        position: 'insideBottom',
                        offset: -12,
                        style: { fontSize: 11, fill: '#64748B', fontWeight: 600 },
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="Contractor Callouts"
                      domain={[0, scatterAnalysis.domainMaxY]}
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      tickLine={false}
                      label={{
                        value: 'Callouts',
                        angle: -90,
                        position: 'insideLeft',
                        offset: 18,
                        style: { fontSize: 11, fill: '#64748B', fontWeight: 600 },
                      }}
                    />
                    <ZAxis type="number" dataKey="z" range={[70, 340]} name="Problem Score" />
                    <Tooltip
                      content={<FocusMatrixTooltip />}
                      cursor={{ strokeDasharray: '3 3', stroke: '#94A3B8' }}
                    />
                    <Scatter
                      data={scatterAnalysis.points}
                      onClick={(point: unknown) => {
                        const datum =
                          (point as { payload?: ScatterDatum })?.payload ||
                          (point as ScatterDatum);
                        if (datum?.assetId) {
                          onInspectTimeline(datum.assetId);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {scatterAnalysis.points.map((pt) => (
                        <Cell
                          key={pt.assetId}
                          fill={getTierColor(pt.tier)}
                          fillOpacity={pt.tier === 'Immediate Focus' ? 0.88 : 0.78}
                          stroke={getTierColor(pt.tier)}
                          strokeWidth={1.5}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Shaded upper-right = Priority Focus Zone</span>
                <span className="font-mono tabular-nums">
                  {scatterAnalysis.points.length} faulted asset{scatterAnalysis.points.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
