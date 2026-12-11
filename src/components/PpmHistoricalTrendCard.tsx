import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  Minus,
  TrendingUp,
} from 'lucide-react';
import { AssetItem } from '../types';
import {
  buildPpmHistoricalTrend,
  type HistoricalTrendPeriod,
  type TrendScopeFilter,
} from '../utils/ppmHistoricalTrend';

interface PpmHistoricalTrendCardProps {
  assets: AssetItem[];
  onFilterDue: (due: 'all' | 'overdue' | 'due_30_days' | 'scheduled' | 'unscheduled') => void;
  onFilterSFG: (tier: string) => void;
}

const SCOPE_OPTIONS: { key: TrendScopeFilter; label: string }[] = [
  { key: 'all', label: 'All Assets' },
  { key: 'Statutory', label: 'Statutory' },
  { key: 'Mandatory', label: 'Mandatory' },
];

const formatDeltaPoints = (delta: number): string => {
  if (delta > 0) return `+${delta} pts`;
  if (delta < 0) return `${delta} pts`;
  return '0 pts';
};

const getRateToneClass = (rate: number): string => {
  if (rate >= 90) return 'text-emerald-700 dark:text-emerald-400';
  if (rate >= 75) return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
};

const getDeltaToneClass = (delta: number): string => {
  if (delta > 0) return 'text-emerald-700 dark:text-emerald-400';
  if (delta < 0) return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-600 dark:text-slate-400';
};

const TrendTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: HistoricalTrendPeriod }>;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="bg-slate-950/95 text-white p-3 rounded-lg border border-slate-700/90 shadow-xl text-xs min-w-[220px] pointer-events-none">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-slate-800">
        <div>
          <div className="font-bold text-white">
            {point.label}
            {point.isCurrentMonth ? ' · Current Month' : ''}
          </div>
          <div className="text-[10px] text-slate-400">{point.dateRangeLabel}</div>
        </div>
        <span
          className={`font-mono font-bold text-sm tabular-nums ${
            point.completionRate >= 90
              ? 'text-emerald-400'
              : point.completionRate >= 75
              ? 'text-amber-400'
              : 'text-rose-400'
          }`}
        >
          {point.completionRate}%
        </span>
      </div>

      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span>Completed / On-Schedule</span>
          <span className="font-semibold text-white">
            {point.completedCount} / {point.dueCount}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span>Missed / Overdue</span>
          <span className={point.overdueCount > 0 ? 'font-semibold text-rose-300' : 'text-slate-400'}>
            {point.overdueCount}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span>Logged Sign-Offs</span>
          <span className="font-semibold text-sky-300">{point.loggedCompletions}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300 pt-1 mt-1 border-t border-slate-800">
          <span>Statutory Rate</span>
          <span className="font-semibold text-white">{point.statutoryRate}%</span>
        </div>
        {point.deltaFromPrior !== null && (
          <div className="flex items-center justify-between text-slate-400">
            <span>Change vs Prior Period</span>
            <span
              className={`font-semibold ${
                point.deltaFromPrior > 0
                  ? 'text-emerald-400'
                  : point.deltaFromPrior < 0
                  ? 'text-rose-400'
                  : 'text-slate-300'
              }`}
            >
              {formatDeltaPoints(point.deltaFromPrior)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

interface CustomDotProps {
  cx?: number;
  cy?: number;
  payload?: HistoricalTrendPeriod;
}

const TrendSeriesDot: React.FC<CustomDotProps> = ({ cx, cy, payload }) => {
  if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) return null;

  if (payload.isCurrentMonth) {
    const strokeColor =
      payload.completionRate >= 90
        ? '#16a34a'
        : payload.completionRate >= 75
        ? '#d97706'
        : '#dc2626';
    return (
      <g>
        <circle cx={cx} cy={cy} r={8} fill={strokeColor} fillOpacity={0.16} />
        <circle cx={cx} cy={cy} r={4.5} fill="#ffffff" stroke={strokeColor} strokeWidth={2.5} />
      </g>
    );
  }

  return <circle cx={cx} cy={cy} r={3.5} fill="#2563eb" stroke="#ffffff" strokeWidth={1.5} />;
};

export const PpmHistoricalTrendCard: React.FC<PpmHistoricalTrendCardProps> = React.memo(({
  assets,
  onFilterDue,
  onFilterSFG,
}) => {
  const [scope, setScope] = useState<TrendScopeFilter>('all');

  const trend = useMemo(() => buildPpmHistoricalTrend(assets, scope), [assets, scope]);

  const {
    periods,
    currentMonth,
    previousQuarter,
    fourQuarterAvgRate,
    deltaVsPreviousQuarter,
    deltaVsFourQuarterAvg,
    totalTrackedAssets,
  } = trend;

  // Dynamic Y-axis floor so small percentage shifts remain legible while anchoring at 100%
  const yDomainMin = useMemo(() => {
    const minRate = Math.min(...periods.map((p) => p.completionRate), fourQuarterAvgRate);
    if (minRate >= 80) return 60;
    if (minRate >= 50) return 40;
    return 0;
  }, [periods, fourQuarterAvgRate]);

  const DeltaIcon =
    deltaVsPreviousQuarter > 0
      ? ArrowUpRight
      : deltaVsPreviousQuarter < 0
      ? ArrowDownRight
      : Minus;

  const AvgDeltaIcon =
    deltaVsFourQuarterAvg > 0
      ? ArrowUpRight
      : deltaVsFourQuarterAvg < 0
      ? ArrowDownRight
      : Minus;

  return (
    <section
      id="ppm-historical-trend-card"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs p-4 sm:p-5 mb-4 animate-fadeIn"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Historical PPM Completion Rate Trend
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>Comparing {currentMonth.label} against previous 4 quarters</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {totalTrackedAssets} active {totalTrackedAssets === 1 ? 'asset' : 'assets'}
            </span>
            <span aria-hidden="true">·</span>
            <span>4-quarter avg {fourQuarterAvgRate}%</span>
          </p>
        </div>

        {/* Interactive Scope Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg self-start lg:self-auto shrink-0">
          {SCOPE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setScope(opt.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === opt.key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {totalTrackedAssets === 0 ? (
        <div className="py-10 text-center">
          <CalendarRange className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No scheduled assets in this scope
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add PPM schedules or switch back to All Assets to view quarterly completion trends.
          </p>
          {scope !== 'all' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              Show All Assets
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Headline Comparison Strip (No nested boxes — hairline dividers only) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800 py-4">
            {/* Current Month Performance */}
            <div className="pb-3 sm:pb-0 sm:pr-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Current Month · {currentMonth.label}
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span
                  className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${getRateToneClass(
                    currentMonth.completionRate
                  )}`}
                >
                  {currentMonth.completionRate}%
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {currentMonth.completedCount}/{currentMonth.dueCount} on schedule
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {currentMonth.overdueCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (scope !== 'all') onFilterSFG(scope);
                      onFilterDue('overdue');
                    }}
                    className="text-rose-700 dark:text-rose-400 hover:underline font-medium cursor-pointer font-mono tabular-nums"
                  >
                    {currentMonth.overdueCount} overdue requiring sign-off
                  </button>
                ) : (
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    All active schedules on track
                  </span>
                )}
              </div>
            </div>

            {/* Variance vs Previous Quarter */}
            <div className="py-3 sm:py-0 sm:px-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                vs Previous Quarter ({previousQuarter.label})
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${getDeltaToneClass(
                    deltaVsPreviousQuarter
                  )}`}
                >
                  <DeltaIcon className="w-5 h-5 shrink-0" />
                  <span>{formatDeltaPoints(deltaVsPreviousQuarter)}</span>
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {previousQuarter.label} closed at {previousQuarter.completionRate}% ({previousQuarter.completedCount}/{previousQuarter.dueCount})
              </div>
            </div>

            {/* Variance vs 4-Quarter Average */}
            <div className="pt-3 sm:pt-0 sm:pl-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                vs 4-Quarter Benchmark
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${getDeltaToneClass(
                    deltaVsFourQuarterAvg
                  )}`}
                >
                  <AvgDeltaIcon className="w-5 h-5 shrink-0" />
                  <span>{formatDeltaPoints(deltaVsFourQuarterAvg)}</span>
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                4-quarter rolling average: {fourQuarterAvgRate}% · Statutory {currentMonth.statutoryRate}%
              </div>
            </div>
          </div>

          {/* Trend Visualization */}
          <div className="pt-2 pb-1">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-blue-600 dark:bg-blue-400 inline-block" />
                  <span>Completion Rate (%)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-t border-dashed border-slate-400 dark:border-slate-500 inline-block" />
                  <span>4-Quarter Avg ({fourQuarterAvgRate}%)</span>
                </span>
                {scope === 'all' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-t-2 border-dotted border-rose-500 inline-block" />
                    <span>Statutory Rate (%)</span>
                  </span>
                )}
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {periods[0].label} – {currentMonth.label}
              </span>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={periods}
                  margin={{ top: 12, right: 16, left: -14, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="ppmTrendAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    strokeOpacity={0.22}
                  />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    domain={[yDomainMin, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<TrendTooltip />} />
                  <ReferenceLine
                    y={fourQuarterAvgRate}
                    stroke="#64748b"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                  />
                  <Area
                    type="monotone"
                    dataKey="completionRate"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fill="url(#ppmTrendAreaFill)"
                    dot={<TrendSeriesDot />}
                    activeDot={{ r: 6, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                  {scope === 'all' && (
                    <Line
                      type="monotone"
                      dataKey="statutoryRate"
                      stroke="#e11d48"
                      strokeWidth={1.75}
                      strokeDasharray="3 3"
                      dot={false}
                      activeDot={{ r: 4, fill: '#e11d48', stroke: '#ffffff', strokeWidth: 1.5 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 5-Period Comparison Strip (4 Quarters + Current Month) */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
            {periods.map((period) => {
              const isCurrent = period.isCurrentMonth;
              return (
                <div
                  key={period.id}
                  className={`py-2 sm:py-0.5 sm:px-3 first:sm:pl-0 last:sm:pr-0 ${
                    isCurrent ? 'bg-blue-50/40 dark:bg-blue-950/25 sm:rounded-r-lg sm:pl-3 sm:pr-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span
                      className={
                        isCurrent
                          ? 'font-bold text-blue-800 dark:text-blue-300'
                          : 'font-semibold text-slate-600 dark:text-slate-300'
                      }
                    >
                      {period.label}
                    </span>
                    {period.deltaFromPrior !== null && (
                      <span
                        className={`font-mono tabular-nums font-semibold ${getDeltaToneClass(
                          period.deltaFromPrior
                        )}`}
                      >
                        {period.deltaFromPrior > 0 ? `+${period.deltaFromPrior}` : period.deltaFromPrior}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span
                      className={`text-base font-bold font-mono tabular-nums ${getRateToneClass(
                        period.completionRate
                      )}`}
                    >
                      {period.completionRate}%
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {period.completedCount}/{period.dueCount}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 truncate">
                    {isCurrent
                      ? 'Current Month (MTD)'
                      : `${period.loggedCompletions} logged`}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
});

PpmHistoricalTrendCard.displayName = 'PpmHistoricalTrendCard';
