import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import type { AssetItem, BSRIARisk, CalloutRecord } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import { findAssetForCallout } from '../../utils/calloutAssetLink';

export interface MonthlyFailureRiskTrendChartProps {
  activeCompanyName: string;
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs?: ReactiveBreakdownJob[];
  startDate?: string; // YYYY-MM-DD inclusive
  endDate?: string; // YYYY-MM-DD inclusive
  dateRangeLabel?: string;
  isDateRangeNarrowed?: boolean;
  onResetDateRange?: () => void;
}

type TrendSeriesMode = 'summary' | 'by_risk';

interface MonthlyTrendDatum {
  monthId: string; // YYYY-MM
  shortLabel: string; // e.g. "Jan '26"
  fullLabel: string; // e.g. "January 2026"
  totalFailures: number;
  criticalHighFailures: number;
  Critical: number;
  High: number;
  Medium: number;
  Low: number;
  calloutsCount: number;
  reactiveCount: number;
  avgBsriaScore: number | null; // 1.0 - 5.0 (null when 0 failures in month)
  maxBsriaScore: number | null;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const RISK_SERIES_META: Array<{
  key: BSRIARisk;
  label: string;
  color: string;
  swatchClass: string;
  textClass: string;
}> = [
  {
    key: 'Critical',
    label: 'Critical',
    color: '#DC2626',
    swatchClass: 'bg-red-600',
    textClass: 'text-red-700 dark:text-red-400',
  },
  {
    key: 'High',
    label: 'High',
    color: '#EA580C',
    swatchClass: 'bg-orange-600',
    textClass: 'text-orange-700 dark:text-orange-400',
  },
  {
    key: 'Medium',
    label: 'Medium',
    color: '#D97706',
    swatchClass: 'bg-amber-600',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  {
    key: 'Low',
    label: 'Low',
    color: '#2563EB',
    swatchClass: 'bg-blue-600',
    textClass: 'text-blue-700 dark:text-blue-400',
  },
];

function normalizeRisk(raw?: string | null): BSRIARisk | null {
  if (raw === 'Critical' || raw === 'High' || raw === 'Medium' || raw === 'Low') {
    return raw;
  }
  return null;
}

function riskFromPriority(priority?: string | null): BSRIARisk {
  if (priority === 'Emergency') return 'Critical';
  if (priority === 'Urgent') return 'High';
  return 'Medium';
}

function defaultScoreForRisk(risk: BSRIARisk): number {
  switch (risk) {
    case 'Critical':
      return 5;
    case 'High':
      return 4;
    case 'Medium':
      return 3;
    case 'Low':
    default:
      return 2;
  }
}

function resolveBsriaScore(asset: AssetItem | undefined | null, fallbackRisk: BSRIARisk): number {
  const raw = Number(asset?.bsriaScore);
  if (Number.isFinite(raw) && raw > 0) {
    // Normalize 1-25 matrix scores onto the standard 1-5 BSRIA scale if encountered
    const scaled = raw > 5 ? raw / 5 : raw;
    return Math.round(Math.min(5, Math.max(1, scaled)) * 10) / 10;
  }
  return defaultScoreForRisk(fallbackRisk);
}

function cleanBuildingName(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Unassigned Building';
  const lower = trimmed.toLowerCase();
  if (lower === 'unassigned' || lower === 'none' || lower === 'n/a' || lower === '-') {
    return 'Unassigned Building';
  }
  return trimmed;
}

function extractIsoDate(dateStr?: string | null): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  const dt = new Date(parsed);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function buildMonthSlotsForRange(
  startIso?: string,
  endIso?: string
): {
  slots: Array<{ monthId: string; shortLabel: string; fullLabel: string }>;
  effectiveStartIso: string;
  effectiveEndIso: string;
} {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const defaultStartDt = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const defaultStartIso = `${defaultStartDt.getFullYear()}-${String(defaultStartDt.getMonth() + 1).padStart(2, '0')}-01`;

  let effectiveStartIso =
    startIso && /^\d{4}-\d{2}-\d{2}$/.test(startIso) ? startIso : defaultStartIso;
  let effectiveEndIso =
    endIso && /^\d{4}-\d{2}-\d{2}$/.test(endIso) ? endIso : todayIso;

  if (effectiveStartIso > effectiveEndIso) {
    const tmp = effectiveStartIso;
    effectiveStartIso = effectiveEndIso;
    effectiveEndIso = tmp;
  }

  const [sy, sm] = effectiveStartIso.split('-').map(Number);
  const [ey, em] = effectiveEndIso.split('-').map(Number);

  const startTotal = sy * 12 + (sm - 1);
  const endTotal = ey * 12 + (em - 1);
  // Cap at 36 months to keep X-axis readable for extreme custom spans
  const clampedStartTotal = Math.max(startTotal, endTotal - 35);

  const slots: Array<{ monthId: string; shortLabel: string; fullLabel: string }> = [];
  for (let absMonth = clampedStartTotal; absMonth <= endTotal; absMonth += 1) {
    const y = Math.floor(absMonth / 12);
    const m = absMonth % 12;
    const monthId = `${y}-${String(m + 1).padStart(2, '0')}`;
    slots.push({
      monthId,
      shortLabel: `${MONTH_SHORT[m]} '${String(y).slice(-2)}`,
      fullLabel: `${MONTH_FULL[m]} ${y}`,
    });
  }

  return { slots, effectiveStartIso, effectiveEndIso };
}

export const MonthlyFailureRiskTrendChart: React.FC<MonthlyFailureRiskTrendChartProps> = ({
  activeCompanyName,
  assets,
  callouts,
  reactiveJobs = [],
  startDate,
  endDate,
  dateRangeLabel,
  isDateRangeNarrowed = false,
  onResetDateRange,
}) => {
  const [seriesMode, setSeriesMode] = useState<TrendSeriesMode>('summary');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('all');
  const [showBsriaScoreLine, setShowBsriaScoreLine] = useState<boolean>(true);
  const [visibleRisks, setVisibleRisks] = useState<Record<BSRIARisk, boolean>>({
    Critical: true,
    High: true,
    Medium: true,
    Low: true,
  });

  const toggleRiskLine = (risk: BSRIARisk) => {
    setVisibleRisks((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[risk] && activeCount === 1) {
        return { Critical: true, High: true, Medium: true, Low: true };
      }
      return { ...prev, [risk]: !prev[risk] };
    });
  };

  // Distinct building options sorted alphabetically
  const buildingOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (!a.isVirtualParent && a.building) {
        const cleaned = cleanBuildingName(a.building);
        if (cleaned !== 'Unassigned Building') set.add(cleaned);
      }
    }
    for (const c of callouts) {
      if (c.building) {
        const cleaned = cleanBuildingName(c.building);
        if (cleaned !== 'Unassigned Building') set.add(cleaned);
      }
    }
    for (const j of reactiveJobs) {
      if (j.site) {
        const cleaned = cleanBuildingName(j.site);
        if (cleaned !== 'Unassigned Building') set.add(cleaned);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets, callouts, reactiveJobs]);

  const trendSummary = useMemo(() => {
    const { slots, effectiveStartIso, effectiveEndIso } = buildMonthSlotsForRange(
      startDate,
      endDate
    );

    const physicalAssets = assets.filter((a) => !a.isVirtualParent);
    const assetById = new Map<string, AssetItem>();
    const assetByCode = new Map<string, AssetItem>();
    for (const a of physicalAssets) {
      assetById.set(a.id, a);
      if (a.assetCode) {
        assetByCode.set(a.assetCode.trim().toLowerCase(), a);
      }
    }

    // Compute portfolio baseline BSRIA score for the selected building scope
    const scopedAssets = physicalAssets.filter(
      (a) => selectedBuilding === 'all' || cleanBuildingName(a.building) === selectedBuilding
    );
    let portfolioScoreSum = 0;
    for (const a of scopedAssets) {
      const risk = normalizeRisk(a.bsriaRisk) || 'Medium';
      portfolioScoreSum += resolveBsriaScore(a, risk);
    }
    const portfolioBaselineBsria =
      scopedAssets.length > 0
        ? Math.round((portfolioScoreSum / scopedAssets.length) * 100) / 100
        : null;

    type MonthAcc = {
      slot: { monthId: string; shortLabel: string; fullLabel: string };
      Critical: number;
      High: number;
      Medium: number;
      Low: number;
      calloutsCount: number;
      reactiveCount: number;
      bsriaSum: number;
      bsriaCount: number;
      bsriaMax: number;
    };

    const bucketMap = new Map<string, MonthAcc>();
    for (const slot of slots) {
      bucketMap.set(slot.monthId, {
        slot,
        Critical: 0,
        High: 0,
        Medium: 0,
        Low: 0,
        calloutsCount: 0,
        reactiveCount: 0,
        bsriaSum: 0,
        bsriaCount: 0,
        bsriaMax: 0,
      });
    }

    // 1. Contractor Callouts (strictly filtered by exact ISO date range)
    for (const callout of callouts) {
      const eventIso = extractIsoDate(callout.calloutDateTime);
      if (!eventIso || eventIso < effectiveStartIso || eventIso > effectiveEndIso) continue;
      const monthId = eventIso.slice(0, 7);
      const acc = bucketMap.get(monthId);
      if (!acc) continue;

      const linkedAsset =
        (callout.assetId ? assetById.get(callout.assetId) : undefined) ||
        findAssetForCallout(callout, physicalAssets, { allowFallback: false });

      const building = cleanBuildingName(linkedAsset?.building || callout.building);
      if (selectedBuilding !== 'all' && building !== selectedBuilding) continue;

      const risk = normalizeRisk(linkedAsset?.bsriaRisk) || riskFromPriority(callout.priority);
      const score = resolveBsriaScore(linkedAsset, risk);

      acc[risk] += 1;
      acc.calloutsCount += 1;
      acc.bsriaSum += score;
      acc.bsriaCount += 1;
      if (score > acc.bsriaMax) acc.bsriaMax = score;
    }

    // 2. In-House Reactive Breakdown Jobs (strictly filtered by exact ISO date range)
    for (const job of reactiveJobs) {
      const eventIso = extractIsoDate(job.createdAt || job.updatedAt);
      if (!eventIso || eventIso < effectiveStartIso || eventIso > effectiveEndIso) continue;
      const monthId = eventIso.slice(0, 7);
      const acc = bucketMap.get(monthId);
      if (!acc) continue;

      const linkedAsset =
        (job.assetId ? assetById.get(job.assetId) : undefined) ||
        (job.assetCode ? assetByCode.get(job.assetCode.trim().toLowerCase()) : undefined);

      const building = cleanBuildingName(linkedAsset?.building || job.site);
      if (selectedBuilding !== 'all' && building !== selectedBuilding) continue;

      const risk = normalizeRisk(linkedAsset?.bsriaRisk) || riskFromPriority(job.urgency);
      const score = resolveBsriaScore(linkedAsset, risk);

      acc[risk] += 1;
      acc.reactiveCount += 1;
      acc.bsriaSum += score;
      acc.bsriaCount += 1;
      if (score > acc.bsriaMax) acc.bsriaMax = score;
    }

    const rows: MonthlyTrendDatum[] = slots.map((slot) => {
      const acc = bucketMap.get(slot.monthId)!;
      const totalFailures = acc.Critical + acc.High + acc.Medium + acc.Low;
      return {
        monthId: slot.monthId,
        shortLabel: slot.shortLabel,
        fullLabel: slot.fullLabel,
        totalFailures,
        criticalHighFailures: acc.Critical + acc.High,
        Critical: acc.Critical,
        High: acc.High,
        Medium: acc.Medium,
        Low: acc.Low,
        calloutsCount: acc.calloutsCount,
        reactiveCount: acc.reactiveCount,
        avgBsriaScore:
          acc.bsriaCount > 0
            ? Math.round((acc.bsriaSum / acc.bsriaCount) * 100) / 100
            : null,
        maxBsriaScore: acc.bsriaCount > 0 ? acc.bsriaMax : null,
      };
    });

    const totalFailuresInRange = rows.reduce((sum, r) => sum + r.totalFailures, 0);
    const totalCriticalHighInRange = rows.reduce((sum, r) => sum + r.criticalHighFailures, 0);
    let weightedScoreSum = 0;
    for (const r of rows) {
      if (r.avgBsriaScore !== null && r.totalFailures > 0) {
        weightedScoreSum += r.avgBsriaScore * r.totalFailures;
      }
    }
    const overallAvgBsria =
      totalFailuresInRange > 0
        ? Math.round((weightedScoreSum / totalFailuresInRange) * 100) / 100
        : null;

    const peakMonth = rows.reduce<MonthlyTrendDatum | null>(
      (best, row) => (!best || row.totalFailures > best.totalFailures ? row : best),
      null
    );

    // Adaptive momentum comparison across the active date range
    let momentumDeltaPct: number | null = null;
    let momentumLabel = '3m trend';
    if (rows.length >= 6) {
      const recent3 = rows.slice(-3).reduce((s, r) => s + r.totalFailures, 0);
      const prior3 = rows.slice(-6, -3).reduce((s, r) => s + r.totalFailures, 0);
      if (prior3 > 0) {
        momentumDeltaPct = Math.round(((recent3 - prior3) / prior3) * 100);
        momentumLabel = '3m trend';
      }
    } else if (rows.length >= 2) {
      const splitIdx = Math.floor(rows.length / 2);
      const firstHalf = rows.slice(0, splitIdx).reduce((s, r) => s + r.totalFailures, 0);
      const secondHalf = rows.slice(splitIdx).reduce((s, r) => s + r.totalFailures, 0);
      if (firstHalf > 0) {
        momentumDeltaPct = Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
        momentumLabel = rows.length === 2 ? 'MoM' : 'period trend';
      }
    }

    const rangeLabel =
      dateRangeLabel ||
      (slots.length === 1
        ? slots[0].fullLabel
        : `${slots[0].shortLabel} – ${slots[slots.length - 1].shortLabel}`);

    return {
      rows,
      monthCount: slots.length,
      totalFailures12m: totalFailuresInRange,
      totalCriticalHigh12m: totalCriticalHighInRange,
      overallAvgBsria,
      portfolioBaselineBsria,
      peakMonth: peakMonth && peakMonth.totalFailures > 0 ? peakMonth : null,
      momentumDeltaPct,
      momentumLabel,
      rangeLabel,
    };
  }, [assets, callouts, reactiveJobs, selectedBuilding, startDate, endDate, dateRangeLabel]);

  const hasCustomFilter =
    selectedBuilding !== 'all' ||
    !showBsriaScoreLine ||
    isDateRangeNarrowed ||
    Object.values(visibleRisks).some((v) => !v);

  const handleReset = () => {
    setSelectedBuilding('all');
    setShowBsriaScoreLine(true);
    setVisibleRisks({ Critical: true, High: true, Medium: true, Low: true });
    if (onResetDateRange) onResetDateRange();
  };

  return (
    <section
      id="data-hub-monthly-failure-risk-trend"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
              {isDateRangeNarrowed
                ? 'Asset Failure & BSRIA Risk Score Trend'
                : '12-Month Asset Failure & BSRIA Risk Score Trend'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{selectedBuilding === 'all' ? activeCompanyName : selectedBuilding}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{trendSummary.rangeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
              {trendSummary.totalFailures12m} failures ({trendSummary.monthCount}m)
            </span>
            {trendSummary.overallAvgBsria !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Avg Failed BSRIA:{' '}
                  <strong className="font-mono tabular-nums font-semibold text-violet-700 dark:text-violet-400">
                    {trendSummary.overallAvgBsria.toFixed(2)}/5
                  </strong>
                  {trendSummary.portfolioBaselineBsria !== null && (
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {' '}
                      (estate avg {trendSummary.portfolioBaselineBsria.toFixed(2)}/5)
                    </span>
                  )}
                </span>
              </>
            )}
            {trendSummary.peakMonth && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Peak:{' '}
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {trendSummary.peakMonth.shortLabel}
                  </strong>{' '}
                  <span className="font-mono tabular-nums">
                    ({trendSummary.peakMonth.totalFailures})
                  </span>
                </span>
              </>
            )}
            {trendSummary.momentumDeltaPct !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-mono tabular-nums font-semibold ${
                    trendSummary.momentumDeltaPct > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : trendSummary.momentumDeltaPct < 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {trendSummary.momentumDeltaPct > 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : trendSummary.momentumDeltaPct < 0 ? (
                    <TrendingDown className="w-3.5 h-3.5" />
                  ) : null}
                  <span>
                    {trendSummary.momentumDeltaPct > 0 ? '+' : ''}
                    {trendSummary.momentumDeltaPct}% {trendSummary.momentumLabel}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Building Filter */}
          {buildingOptions.length > 0 && (
            <select
              aria-label="Filter 12-month trend by building"
              value={selectedBuilding}
              onChange={(e) => setSelectedBuilding(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer max-w-[200px] truncate"
            >
              <option value="all">All Buildings ({buildingOptions.length})</option>
              {buildingOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          {/* Series Mode Segmented Control */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {(
              [
                { id: 'summary' as TrendSeriesMode, label: 'Totals & BSRIA' },
                { id: 'by_risk' as TrendSeriesMode, label: 'By Risk Tier' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeriesMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  seriesMode === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasCustomFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Reset trend filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Series Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {seriesMode === 'summary' ? (
            <>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100">
                <span className="w-3 h-0.5 bg-blue-600 rounded-full shrink-0" aria-hidden="true" />
                <span>Total Failures</span>
                <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                  {trendSummary.totalFailures12m}
                </span>
              </div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100">
                <span className="w-3 h-0.5 bg-red-600 rounded-full shrink-0" aria-hidden="true" />
                <span>Critical &amp; High</span>
                <span className="font-mono tabular-nums font-bold text-red-700 dark:text-red-400">
                  {trendSummary.totalCriticalHigh12m}
                </span>
              </div>
            </>
          ) : (
            RISK_SERIES_META.map((item) => {
              const active = visibleRisks[item.key];
              const sum = trendSummary.rows.reduce((s, r) => s + r[item.key], 0);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleRiskLine(item.key)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      : 'bg-transparent border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60'
                  }`}
                >
                  <span
                    className={`w-2.5 h-0.5 rounded-full shrink-0 ${item.swatchClass}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  <span className={`font-mono tabular-nums font-bold ${active ? item.textClass : ''}`}>
                    {sum}
                  </span>
                </button>
              );
            })
          )}

          {/* Toggleable Secondary Axis BSRIA Score Line */}
          <button
            type="button"
            onClick={() => setShowBsriaScoreLine((prev) => !prev)}
            aria-pressed={showBsriaScoreLine}
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              showBsriaScoreLine
                ? 'bg-violet-50/70 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800 text-violet-900 dark:text-violet-200'
                : 'bg-transparent border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60'
            }`}
            title="Toggle Avg BSRIA Risk Score (1–5 right axis)"
          >
            <span
              className="w-3 border-t-2 border-dashed border-violet-600 dark:border-violet-400 shrink-0"
              aria-hidden="true"
            />
            <span>Avg BSRIA Risk Score (1–5)</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          Left axis: Failures · Right axis: BSRIA 1–5
        </span>
      </div>

      {/* Recharts Line Chart */}
      {trendSummary.totalFailures12m === 0 ? (
        <div className="h-[250px] flex flex-col items-center justify-center text-center px-6 rounded-lg bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No failure events recorded in {trendSummary.rangeLabel}
            {selectedBuilding !== 'all' ? ` for ${selectedBuilding}` : ''}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
            Expand the date range above or clear building filters to view historical contractor callouts, reactive breakdowns, and weighted BSRIA risk scores (1–5).
          </p>
          {(selectedBuilding !== 'all' || isDateRangeNarrowed) && (
            <button
              type="button"
              onClick={handleReset}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Last 12 Months</span>
            </button>
          )}
        </div>
      ) : (
        <div className="h-[285px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={trendSummary.rows}
              margin={{ top: 12, right: showBsriaScoreLine ? 8 : 16, left: -14, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148, 163, 184, 0.25)"
              />
              <XAxis
                dataKey="shortLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                dy={6}
              />
              <YAxis
                yAxisId="failures"
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
              />
              {showBsriaScoreLine && (
                <YAxis
                  yAxisId="bsria"
                  orientation="right"
                  domain={[0, 5]}
                  ticks={[0, 1, 2, 3, 4, 5]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}.0`}
                  tick={{ fontSize: 11, fill: '#7C3AED', fontWeight: 600 }}
                  width={36}
                />
              )}

              {showBsriaScoreLine && trendSummary.portfolioBaselineBsria !== null && (
                <ReferenceLine
                  yAxisId="bsria"
                  y={trendSummary.portfolioBaselineBsria}
                  stroke="#8B5CF6"
                  strokeOpacity={0.35}
                  strokeDasharray="4 4"
                />
              )}

              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const datum = payload[0]?.payload as MonthlyTrendDatum | undefined;
                  if (!datum) return null;

                  return (
                    <div className="bg-slate-900 dark:bg-slate-950 text-white rounded-lg border border-slate-700/80 shadow-xl px-3.5 py-3 text-xs min-w-[230px] space-y-2">
                      <div className="flex items-start justify-between gap-3 pb-1.5 border-b border-slate-800">
                        <div className="font-bold text-white">{datum.fullLabel}</div>
                        <span className="font-mono tabular-nums font-bold text-white shrink-0">
                          {datum.totalFailures} failures
                        </span>
                      </div>

                      {showBsriaScoreLine && (
                        <div className="flex items-center justify-between gap-4 pb-1.5 border-b border-slate-800/80">
                          <span className="inline-flex items-center gap-1.5 text-violet-300 font-medium">
                            <span className="w-2.5 border-t-2 border-dashed border-violet-400" />
                            <span>Avg BSRIA Score</span>
                          </span>
                          <span className="font-mono tabular-nums font-bold text-violet-300">
                            {datum.avgBsriaScore !== null
                              ? `${datum.avgBsriaScore.toFixed(2)} / 5`
                              : 'No events'}
                          </span>
                        </div>
                      )}

                      <div className="space-y-1">
                        {RISK_SERIES_META.map((item) => {
                          const val = datum[item.key];
                          return (
                            <div
                              key={item.key}
                              className="flex items-center justify-between gap-4"
                            >
                              <span className="inline-flex items-center gap-1.5 text-slate-300">
                                <span
                                  className={`w-2 h-2 rounded-xs shrink-0 ${item.swatchClass}`}
                                />
                                <span>{item.label}</span>
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-white">
                                {val}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-1.5 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-2 font-mono tabular-nums">
                        <span>{datum.calloutsCount} callouts</span>
                        <span aria-hidden="true">·</span>
                        <span>{datum.reactiveCount} breakdowns</span>
                        {datum.maxBsriaScore !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>max {datum.maxBsriaScore.toFixed(1)}/5</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                }}
              />

              {seriesMode === 'summary' ? (
                <>
                  <Line
                    yAxisId="failures"
                    type="monotone"
                    dataKey="totalFailures"
                    name="Total Failures"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                  <Line
                    yAxisId="failures"
                    type="monotone"
                    dataKey="criticalHighFailures"
                    name="Critical & High Failures"
                    stroke="#DC2626"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#DC2626', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#DC2626', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </>
              ) : (
                RISK_SERIES_META.map((item) => {
                  if (!visibleRisks[item.key]) return null;
                  return (
                    <Line
                      key={item.key}
                      yAxisId="failures"
                      type="monotone"
                      dataKey={item.key}
                      name={`${item.label} Risk Failures`}
                      stroke={item.color}
                      strokeWidth={2}
                      dot={{ r: 3, fill: item.color, strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: item.color, stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  );
                })
              )}

              {showBsriaScoreLine && (
                <Line
                  yAxisId="bsria"
                  type="monotone"
                  dataKey="avgBsriaScore"
                  name="Avg BSRIA Risk Score"
                  stroke="#7C3AED"
                  strokeWidth={2.25}
                  strokeDasharray="6 3"
                  connectNulls
                  dot={{ r: 3.5, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5.5, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
