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
import { History, TrendingDown, TrendingUp, X } from 'lucide-react';
import type { AssetItem, CalloutRecord } from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';

export interface MonthlyCalloutVolumeChartProps {
  assets: AssetItem[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  selectedBuilding: string;
  selectedSystem: string;
  searchQuery: string;
  onInspectAssetTimeline: (assetId: string) => void;
}

type LineSeriesMode = 'callouts_priority' | 'callouts_vs_inhouse';

interface MonthAssetHit {
  assetId: string;
  assetCode: string;
  assetName: string;
  count: number;
}

interface MonthlyCalloutDatum {
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. "Jan '26"
  fullLabel: string; // e.g. "January 2026"
  callouts: number;
  highPriorityCallouts: number; // Emergency + Urgent
  emergencyCallouts: number;
  urgentCallouts: number;
  openCallouts: number;
  inHouseJobs: number;
  topAssets: MonthAssetHit[];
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

function normalizeKey(value: string | undefined | null): string {
  return (value || '').trim().toLowerCase();
}

function parseDateSafe(input: string | undefined | null): Date | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function buildTrailing12Months(referenceDate: Date): Array<{
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
}> {
  const slots: Array<{ monthKey: string; shortLabel: string; fullLabel: string }> = [];
  const baseYear = referenceDate.getFullYear();
  const baseMonth = referenceDate.getMonth();

  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(baseYear, baseMonth - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    slots.push({
      monthKey: `${y}-${String(m + 1).padStart(2, '0')}`,
      shortLabel: `${MONTH_SHORT[m]} '${String(y).slice(-2)}`,
      fullLabel: `${MONTH_FULL[m]} ${y}`,
    });
  }
  return slots;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlyCalloutDatum }>;
  seriesMode: LineSeriesMode;
}

const MonthlyCalloutTooltip: React.FC<CustomTooltipProps> = ({ active, payload, seriesMode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 max-w-[280px] text-xs">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-slate-900 dark:text-white">{row.fullLabel}</span>
        {row.openCallouts > 0 && (
          <span className="font-mono tabular-nums text-[11px] font-semibold text-red-700 dark:text-rose-400">
            {row.openCallouts} open
          </span>
        )}
      </div>

      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-sans text-slate-600 dark:text-slate-300">
            <span className="w-2.5 h-0.5 bg-red-600 inline-block" />
            Breakdown Callouts
          </span>
          <span className="font-bold text-red-700 dark:text-rose-400">{row.callouts}</span>
        </div>

        {seriesMode === 'callouts_priority' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 font-sans text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-0.5 bg-orange-500 inline-block" />
              Emergency / Urgent
            </span>
            <span className="font-semibold text-orange-700 dark:text-orange-400">
              {row.highPriorityCallouts}
              {row.emergencyCallouts > 0 ? ` (${row.emergencyCallouts} emerg)` : ''}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 font-sans text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
              In-House Jobs
            </span>
            <span className="font-bold text-amber-700 dark:text-amber-400">{row.inHouseJobs}</span>
          </div>
        )}
      </div>

      {row.topAssets.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Top Callout Assets
          </div>
          <div className="space-y-0.5">
            {row.topAssets.slice(0, 3).map((hit) => (
              <div
                key={hit.assetId}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <span className="truncate text-slate-700 dark:text-slate-200">
                  <span className="font-mono font-semibold">{hit.assetCode}</span>
                  {' · '}
                  {hit.assetName}
                </span>
                <span className="font-mono tabular-nums font-bold text-red-700 dark:text-rose-400 shrink-0">
                  {hit.count}
                </span>
              </div>
            ))}
          </div>
          <div className="text-[10px] text-blue-700 dark:text-blue-400 mt-1.5 font-medium">
            Click month point to inspect affected assets
          </div>
        </div>
      )}
    </div>
  );
};

export const MonthlyCalloutVolumeChart: React.FC<MonthlyCalloutVolumeChartProps> = ({
  assets,
  callouts,
  reactiveJobs,
  selectedBuilding,
  selectedSystem,
  searchQuery,
  onInspectAssetTimeline,
}) => {
  const [seriesMode, setSeriesMode] = useState<LineSeriesMode>('callouts_priority');
  const [pinnedMonthKey, setPinnedMonthKey] = useState<string | null>(null);

  const chartAnalysis = useMemo(() => {
    const now = new Date();
    const slots = buildTrailing12Months(now);
    const slotMap = new Map<
      string,
      MonthlyCalloutDatum & { assetHitMap: Map<string, MonthAssetHit> }
    >();

    for (const s of slots) {
      slotMap.set(s.monthKey, {
        monthKey: s.monthKey,
        shortLabel: s.shortLabel,
        fullLabel: s.fullLabel,
        callouts: 0,
        highPriorityCallouts: 0,
        emergencyCallouts: 0,
        urgentCallouts: 0,
        openCallouts: 0,
        inHouseJobs: 0,
        topAssets: [],
        assetHitMap: new Map<string, MonthAssetHit>(),
      });
    }

    const physicalAssets = assets.filter((a) => !a.isVirtualParent);
    const assetById = new Map<string, AssetItem>();
    const assetByCode = new Map<string, AssetItem>();
    for (const asset of physicalAssets) {
      assetById.set(asset.id, asset);
      const codeKey = normalizeKey(asset.assetCode);
      if (codeKey) assetByCode.set(codeKey, asset);
    }

    const q = searchQuery.trim().toLowerCase();

    const matchesScope = (asset: AssetItem | null, fallbackBuilding?: string, fallbackText?: string): boolean => {
      if (selectedBuilding !== 'all') {
        const b = (asset?.building || fallbackBuilding || '').trim();
        if (b !== selectedBuilding) return false;
      }
      if (selectedSystem !== 'all') {
        const sys = (asset?.assetSystem || '').trim();
        if (sys !== selectedSystem) return false;
      }
      if (q) {
        const hay = [
          asset?.assetCode,
          asset?.assetDescription,
          asset?.building,
          asset?.location,
          asset?.assetSystem,
          fallbackBuilding,
          fallbackText,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const knownCalloutIds = new Set<string>();
    for (const c of callouts) {
      knownCalloutIds.add(c.id);
      const parsed = parseDateSafe(c.calloutDateTime || c.updatedAt);
      if (!parsed) continue;
      const bucket = slotMap.get(toMonthKey(parsed));
      if (!bucket) continue;

      const matchedAsset =
        (c.assetId && assetById.get(c.assetId)) ||
        (c.assetCode && assetByCode.get(normalizeKey(c.assetCode))) ||
        null;

      if (!matchesScope(matchedAsset, c.building, `${c.assetCode || ''} ${c.defectDescription || ''}`)) {
        continue;
      }

      bucket.callouts += 1;
      if (c.status !== 'closed') bucket.openCallouts += 1;
      if (c.priority === 'Emergency') {
        bucket.emergencyCallouts += 1;
        bucket.highPriorityCallouts += 1;
      } else if (c.priority === 'Urgent') {
        bucket.urgentCallouts += 1;
        bucket.highPriorityCallouts += 1;
      }

      if (matchedAsset) {
        const existing = bucket.assetHitMap.get(matchedAsset.id) || {
          assetId: matchedAsset.id,
          assetCode: matchedAsset.assetCode,
          assetName: (matchedAsset.assetDescription || '').trim() || matchedAsset.assetCode,
          count: 0,
        };
        existing.count += 1;
        bucket.assetHitMap.set(matchedAsset.id, existing);
      }
    }

    for (const job of reactiveJobs) {
      if (job.id.startsWith('callout-sync-')) continue;
      if (job.escalatedCalloutId && knownCalloutIds.has(job.escalatedCalloutId)) continue;

      const parsed = parseDateSafe(job.createdAt || job.updatedAt);
      if (!parsed) continue;
      const bucket = slotMap.get(toMonthKey(parsed));
      if (!bucket) continue;

      const matchedAsset =
        (job.assetId && assetById.get(job.assetId)) ||
        (job.assetCode && assetByCode.get(normalizeKey(job.assetCode))) ||
        null;

      if (!matchesScope(matchedAsset, job.building, `${job.assetCode || ''} ${job.description || ''}`)) {
        continue;
      }

      bucket.inHouseJobs += 1;
    }

    const data: MonthlyCalloutDatum[] = slots.map((s) => {
      const entry = slotMap.get(s.monthKey)!;
      const topAssets = Array.from(entry.assetHitMap.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.assetCode.localeCompare(b.assetCode);
      });
      return {
        monthKey: entry.monthKey,
        shortLabel: entry.shortLabel,
        fullLabel: entry.fullLabel,
        callouts: entry.callouts,
        highPriorityCallouts: entry.highPriorityCallouts,
        emergencyCallouts: entry.emergencyCallouts,
        urgentCallouts: entry.urgentCallouts,
        openCallouts: entry.openCallouts,
        inHouseJobs: entry.inHouseJobs,
        topAssets,
      };
    });

    const totalCallouts = data.reduce((sum, d) => sum + d.callouts, 0);
    const totalHighPriority = data.reduce((sum, d) => sum + d.highPriorityCallouts, 0);
    const totalInHouse = data.reduce((sum, d) => sum + d.inHouseJobs, 0);
    const monthlyAvg = Number((totalCallouts / 12).toFixed(1));

    let peakMonth: MonthlyCalloutDatum | null = null;
    for (const d of data) {
      if (d.callouts > 0 && (!peakMonth || d.callouts > peakMonth.callouts)) {
        peakMonth = d;
      }
    }

    // Recent 3 months vs prior 3 months momentum
    const recent3 = data.slice(9, 12).reduce((sum, d) => sum + d.callouts, 0);
    const prior3 = data.slice(6, 9).reduce((sum, d) => sum + d.callouts, 0);
    let trendPct: number | null = null;
    if (prior3 > 0) {
      trendPct = Math.round(((recent3 - prior3) / prior3) * 100);
    } else if (recent3 > 0) {
      trendPct = 100;
    } else {
      trendPct = 0;
    }

    return {
      data,
      totalCallouts,
      totalHighPriority,
      totalInHouse,
      monthlyAvg,
      peakMonth,
      recent3,
      prior3,
      trendPct,
      rangeLabel: `${slots[0].shortLabel} – ${slots[slots.length - 1].shortLabel}`,
    };
  }, [assets, callouts, reactiveJobs, selectedBuilding, selectedSystem, searchQuery]);

  const pinnedMonth = useMemo(() => {
    if (!pinnedMonthKey) return null;
    return chartAnalysis.data.find((d) => d.monthKey === pinnedMonthKey) || null;
  }, [chartAnalysis.data, pinnedMonthKey]);

  const scopeDescriptor = useMemo(() => {
    const parts: string[] = [];
    if (selectedBuilding !== 'all') parts.push(selectedBuilding);
    if (selectedSystem !== 'all') parts.push(selectedSystem);
    if (searchQuery.trim()) parts.push(`“${searchQuery.trim()}”`);
    return parts.length > 0 ? parts.join(' · ') : 'Full Estate Scope';
  }, [selectedBuilding, selectedSystem, searchQuery]);

  return (
    <div
      id="audit-monthly-callout-trend-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
              12-Month Breakdown Callout Volume
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">{chartAnalysis.rangeLabel}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{scopeDescriptor}</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly contractor breakdown callouts over the past 12 months — click any month point to inspect the assets behind a spike.
          </p>
        </div>

        {/* Series Mode Toggle */}
        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium self-start shrink-0">
          <button
            type="button"
            onClick={() => setSeriesMode('callouts_priority')}
            className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap ${
              seriesMode === 'callouts_priority'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Callouts &amp; Urgent Split
          </button>
          <button
            type="button"
            onClick={() => setSeriesMode('callouts_vs_inhouse')}
            className={`px-2.5 py-1 rounded-md transition cursor-pointer whitespace-nowrap ${
              seriesMode === 'callouts_vs_inhouse'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Callouts vs. In-House
          </button>
        </div>
      </div>

      {/* Inline Unboxed Metrics & Legend Row */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono tabular-nums">
          <div>
            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
              12m Total:
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {chartAnalysis.totalCallouts}
            </span>
          </div>
          <div>
            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
              Monthly Avg:
            </span>
            <span className="font-bold text-slate-900 dark:text-white">
              {chartAnalysis.monthlyAvg}/mo
            </span>
          </div>
          <div>
            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">
              Peak Month:
            </span>
            <span className="font-bold text-red-700 dark:text-rose-400">
              {chartAnalysis.peakMonth
                ? `${chartAnalysis.peakMonth.shortLabel} (${chartAnalysis.peakMonth.callouts})`
                : 'None'}
            </span>
          </div>
          <div className="inline-flex items-center gap-1">
            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 mr-0.5">
              Last 3m vs Prior 3m:
            </span>
            {chartAnalysis.trendPct !== null && chartAnalysis.trendPct > 0 ? (
              <span className="inline-flex items-center gap-0.5 font-bold text-red-700 dark:text-rose-400">
                <TrendingUp className="w-3.5 h-3.5" />
                +{chartAnalysis.trendPct}%
              </span>
            ) : chartAnalysis.trendPct !== null && chartAnalysis.trendPct < 0 ? (
              <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700 dark:text-emerald-400">
                <TrendingDown className="w-3.5 h-3.5" />
                {chartAnalysis.trendPct}%
              </span>
            ) : (
              <span className="font-semibold text-slate-600 dark:text-slate-300">Flat</span>
            )}
          </div>
        </div>

        {/* Clean Series Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-red-600 inline-block" />
            Breakdown Callouts
          </span>
          {seriesMode === 'callouts_priority' ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-orange-500 inline-block" />
              Emergency / Urgent ({chartAnalysis.totalHighPriority})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-500 inline-block" />
              In-House Jobs ({chartAnalysis.totalInHouse})
            </span>
          )}
          {chartAnalysis.monthlyAvg > 0 && (
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" />
              12m Avg
            </span>
          )}
        </div>
      </div>

      {/* Line Chart Canvas */}
      {chartAnalysis.totalCallouts === 0 &&
      (seriesMode === 'callouts_priority' || chartAnalysis.totalInHouse === 0) ? (
        <div className="h-[230px] flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            No breakdown callouts logged in the last 12 months for this scope
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Clear active building, system, or search filters to view estate-wide monthly callout volume.
          </p>
        </div>
      ) : (
        <div className="w-full h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartAnalysis.data}
              margin={{ top: 10, right: 20, left: -12, bottom: 4 }}
              onClick={(state) => {
                const activePayload = (
                  state as { activePayload?: Array<{ payload?: MonthlyCalloutDatum }> }
                )?.activePayload;
                const clicked = activePayload?.[0]?.payload;
                if (clicked?.monthKey) {
                  setPinnedMonthKey((prev) =>
                    prev === clicked.monthKey ? null : clicked.monthKey
                  );
                }
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148, 163, 184, 0.22)"
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                tickLine={false}
                interval={0}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<MonthlyCalloutTooltip seriesMode={seriesMode} />}
                cursor={{ stroke: 'rgba(148, 163, 184, 0.45)', strokeDasharray: '3 3' }}
              />

              {chartAnalysis.monthlyAvg > 0 && (
                <ReferenceLine
                  y={chartAnalysis.monthlyAvg}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
              )}

              <Line
                type="monotone"
                dataKey="callouts"
                name="Breakdown Callouts"
                stroke="#DC2626"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#DC2626', strokeWidth: 0 }}
                activeDot={{ r: 5.5, fill: '#DC2626', stroke: '#FFFFFF', strokeWidth: 2, className: 'cursor-pointer' }}
              />

              {seriesMode === 'callouts_priority' ? (
                <Line
                  type="monotone"
                  dataKey="highPriorityCallouts"
                  name="Emergency / Urgent"
                  stroke="#EA580C"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  dot={{ r: 2.5, fill: '#EA580C', strokeWidth: 0 }}
                  activeDot={{ r: 4.5, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2, className: 'cursor-pointer' }}
                />
              ) : (
                <Line
                  type="monotone"
                  dataKey="inHouseJobs"
                  name="In-House Jobs"
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#D97706', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 2, className: 'cursor-pointer' }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Interactive Pinned Month Drill-Down Bar */}
      {pinnedMonth && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="font-bold text-slate-900 dark:text-white">
              {pinnedMonth.fullLabel}
            </span>
            <span className="font-mono tabular-nums text-red-700 dark:text-rose-400 font-semibold">
              {pinnedMonth.callouts} callout{pinnedMonth.callouts === 1 ? '' : 's'}
            </span>
            {pinnedMonth.topAssets.length === 0 ? (
              <span className="text-slate-500 dark:text-slate-400">
                No linked plant assets in this month
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400">Affected assets:</span>
                {pinnedMonth.topAssets.slice(0, 5).map((hit) => (
                  <button
                    key={hit.assetId}
                    type="button"
                    onClick={() => onInspectAssetTimeline(hit.assetId)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-400 dark:hover:border-blue-600 text-[11px] font-medium text-slate-800 dark:text-slate-200 transition cursor-pointer"
                    title={`Inspect work timeline for ${hit.assetName}`}
                  >
                    <History className="w-3 h-3 text-slate-400" />
                    <span className="font-mono font-semibold">{hit.assetCode}</span>
                    <span className="font-mono tabular-nums text-red-700 dark:text-rose-400">
                      ({hit.count})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPinnedMonthKey(null)}
            aria-label="Close month breakdown"
            className="self-start sm:self-auto p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
