import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { AssetItem, SFG20Tier } from '../types';
import { isAssetInactiveForPpm } from '../utils/ppmCompletion';

interface MaintenanceCompletionChartProps {
  assets: AssetItem[];
  onFilterDue: (due: 'all' | 'overdue' | 'due_30_days' | 'scheduled' | 'unscheduled') => void;
  onFilterSFG: (tier: string) => void;
  onFilterBuilding?: (building: string) => void;
  currentDueFilter: string;
  currentSFGFilter: string;
  currentBuildingFilter?: string;
}

type BreakdownDimension = 'sfg20' | 'building' | 'velocity';

interface StatusSlice {
  key: 'scheduled' | 'due_30_days' | 'overdue' | 'unscheduled';
  name: string;
  value: number;
  color: string;
  dotClass: string;
  textClass: string;
  percent: number;
}

interface TierBreakdownRow {
  label: string;
  filterKey: string;
  onSchedule: number;
  dueSoon: number;
  overdue: number;
  unscheduled: number;
  scheduledTotal: number;
  total: number;
  completionRate: number;
}

interface VelocityMonthRow {
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
  statutory: number;
  operational: number;
  total: number;
}

const STATUS_COLORS = {
  scheduled: '#16a34a', // Emerald-600
  due_30_days: '#d97706', // Amber-600
  overdue: '#dc2626', // Red-600
  unscheduled: '#94a3b8', // Slate-400
} as const;

function getIsoDateOffset(daysOffset: number): string {
  const dt = new Date();
  dt.setHours(0, 0, 0, 0);
  dt.setDate(dt.getDate() + daysOffset);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function truncateAxisLabel(label: string, maxLen = 14): string {
  if (label.length <= maxLen) return label;
  return `${label.slice(0, maxLen - 1)}…`;
}

const DonutTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: StatusSlice }> }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-slate-950/95 text-white px-3 py-2 rounded-lg border border-slate-700/90 shadow-xl text-xs pointer-events-none">
      <div className="flex items-center gap-2 font-semibold">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-4 font-mono tabular-nums text-[11px] text-slate-300">
        <span>{item.value} {item.value === 1 ? 'asset' : 'assets'}</span>
        <span className="font-bold text-white">{item.percent}%</span>
      </div>
    </div>
  );
};

const BreakdownBarTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: TierBreakdownRow }>;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-slate-950/95 text-white p-3 rounded-lg border border-slate-700/90 shadow-xl text-xs min-w-[205px] pointer-events-none">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-slate-800">
        <span className="font-bold text-white truncate max-w-[140px]">{row.label}</span>
        <span
          className={`font-mono font-bold tabular-nums ${
            row.completionRate >= 90
              ? 'text-emerald-400'
              : row.completionRate >= 75
              ? 'text-amber-400'
              : 'text-rose-400'
          }`}
        >
          {row.completionRate}% On-Time
        </span>
      </div>
      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />
            On Schedule
          </span>
          <span className="font-semibold text-white">{row.onSchedule}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
            Due &le;30d
          </span>
          <span className="font-semibold text-white">{row.dueSoon}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-red-500 inline-block" />
            Overdue
          </span>
          <span className="font-semibold text-rose-300">{row.overdue}</span>
        </div>
        {row.unscheduled > 0 && (
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-slate-400 inline-block" />
              Unscheduled
            </span>
            <span>{row.unscheduled}</span>
          </div>
        )}
      </div>
      <div className="mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
        <span>Total Tracked: {row.total}</span>
        <span className="text-sky-400">Click bar to filter</span>
      </div>
    </div>
  );
};

const VelocityTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: VelocityMonthRow }>;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-slate-950/95 text-white p-3 rounded-lg border border-slate-700/90 shadow-xl text-xs min-w-[190px] pointer-events-none">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-slate-800">
        <span className="font-bold text-white">{row.fullLabel}</span>
        <span className="font-mono font-bold tabular-nums text-emerald-400">
          {row.total} Done
        </span>
      </div>
      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-blue-500 inline-block" />
            Statutory PPMs
          </span>
          <span className="font-semibold text-white">{row.statutory}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />
            Mandatory / Other
          </span>
          <span className="font-semibold text-white">{row.operational}</span>
        </div>
      </div>
    </div>
  );
};

export const MaintenanceCompletionChart: React.FC<MaintenanceCompletionChartProps> = React.memo(({
  assets,
  onFilterDue,
  onFilterSFG,
  onFilterBuilding,
  currentDueFilter,
  currentSFGFilter,
  currentBuildingFilter = '',
}) => {
  const [dimension, setDimension] = useState<BreakdownDimension>('sfg20');

  const analytics = useMemo(() => {
    const todayIso = getIsoDateOffset(0);
    const in30DaysIso = getIsoDateOffset(30);
    const thirtyDaysAgoIso = getIsoDateOffset(-30);

    // Physical, active/maintained assets (exclude virtual parent grouping rows & retired plant)
    const physicalAssets = assets.filter((a) => !a.isVirtualParent && !isAssetInactiveForPpm(a));

    let onScheduleCount = 0;
    let dueSoonCount = 0;
    let overdueCount = 0;
    let unscheduledCount = 0;
    let statutoryScheduled = 0;
    let statutoryCompliant = 0;
    let recentCompletions30d = 0;

    // 1. SFG20 Tier buckets (4-colour official SFG20 model)
    const tiersOrder: SFG20Tier[] = ['Statutory', 'Mandatory', 'Optimal', 'Discretionary'];
    const tierBuckets: Record<
      SFG20Tier,
      { onSchedule: number; dueSoon: number; overdue: number; unscheduled: number }
    > = {
      Statutory: { onSchedule: 0, dueSoon: 0, overdue: 0, unscheduled: 0 },
      Mandatory: { onSchedule: 0, dueSoon: 0, overdue: 0, unscheduled: 0 },
      Optimal: { onSchedule: 0, dueSoon: 0, overdue: 0, unscheduled: 0 },
      Discretionary: { onSchedule: 0, dueSoon: 0, overdue: 0, unscheduled: 0 },
    };

    // 2. Building buckets
    const buildingMap = new Map<
      string,
      { onSchedule: number; dueSoon: number; overdue: number; unscheduled: number }
    >();

    // 3. Trailing 6 months completion velocity buckets
    const now = new Date();
    const monthBuckets: VelocityMonthRow[] = [];
    const monthBucketByKey = new Map<string, VelocityMonthRow>();
    for (let offset = 5; offset >= 0; offset -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const row: VelocityMonthRow = {
        monthKey: key,
        shortLabel: dt.toLocaleDateString('en-GB', { month: 'short' }),
        fullLabel: dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        statutory: 0,
        operational: 0,
        total: 0,
      };
      monthBuckets.push(row);
      monthBucketByKey.set(key, row);
    }

    for (const asset of physicalAssets) {
      const tier: SFG20Tier =
        asset.sfg20Tier === 'Statutory' ||
        asset.sfg20Tier === 'Mandatory' ||
        asset.sfg20Tier === 'Optimal'
          ? asset.sfg20Tier
          : 'Discretionary';
      const buildingName = (asset.building || 'Unassigned').trim() || 'Unassigned';

      let bBucket = buildingMap.get(buildingName);
      if (!bBucket) {
        bBucket = { onSchedule: 0, dueSoon: 0, overdue: 0, unscheduled: 0 };
        buildingMap.set(buildingName, bBucket);
      }

      const due = (asset.nextDueDate || '').trim();
      const hasDate = Boolean(due && due !== 'Unscheduled' && /^\d{4}-\d{2}-\d{2}$/.test(due));

      if (!hasDate) {
        unscheduledCount += 1;
        tierBuckets[tier].unscheduled += 1;
        bBucket.unscheduled += 1;
      } else if (due < todayIso) {
        overdueCount += 1;
        tierBuckets[tier].overdue += 1;
        bBucket.overdue += 1;
        if (tier === 'Statutory') statutoryScheduled += 1;
      } else if (due <= in30DaysIso) {
        dueSoonCount += 1;
        tierBuckets[tier].dueSoon += 1;
        bBucket.dueSoon += 1;
        if (tier === 'Statutory') {
          statutoryScheduled += 1;
          statutoryCompliant += 1;
        }
      } else {
        onScheduleCount += 1;
        tierBuckets[tier].onSchedule += 1;
        bBucket.onSchedule += 1;
        if (tier === 'Statutory') {
          statutoryScheduled += 1;
          statutoryCompliant += 1;
        }
      }

      // Collect unique completion dates per asset from maintenanceLogs + lastCompletedDate
      const seenCompletionDates = new Set<string>();
      if (Array.isArray(asset.maintenanceLogs)) {
        for (const log of asset.maintenanceLogs) {
          const dtStr = (log.completedDate || '').trim().slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dtStr)) {
            seenCompletionDates.add(dtStr);
          }
        }
      }
      const lastDone = (asset.lastCompletedDate || '').trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(lastDone)) {
        seenCompletionDates.add(lastDone);
      }

      for (const completedDate of seenCompletionDates) {
        if (completedDate >= thirtyDaysAgoIso && completedDate <= todayIso) {
          recentCompletions30d += 1;
        }
        const mKey = completedDate.slice(0, 7);
        const mRow = monthBucketByKey.get(mKey);
        if (mRow) {
          if (tier === 'Statutory') mRow.statutory += 1;
          else mRow.operational += 1;
          mRow.total += 1;
        }
      }
    }

    const totalAssets = physicalAssets.length;
    const scheduledTotal = onScheduleCount + dueSoonCount + overdueCount;
    const compliantCount = onScheduleCount + dueSoonCount;
    const overallCompletionRate =
      scheduledTotal > 0 ? Math.round((compliantCount / scheduledTotal) * 100) : 100;
    const statutoryCompletionRate =
      statutoryScheduled > 0 ? Math.round((statutoryCompliant / statutoryScheduled) * 100) : 100;

    const statusSlices: StatusSlice[] = [
      {
        key: 'scheduled',
        name: 'On Schedule',
        value: onScheduleCount,
        color: STATUS_COLORS.scheduled,
        dotClass: 'bg-emerald-600',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        percent: totalAssets > 0 ? Math.round((onScheduleCount / totalAssets) * 100) : 0,
      },
      {
        key: 'due_30_days',
        name: 'Due ≤30 Days',
        value: dueSoonCount,
        color: STATUS_COLORS.due_30_days,
        dotClass: 'bg-amber-600',
        textClass: 'text-amber-700 dark:text-amber-400',
        percent: totalAssets > 0 ? Math.round((dueSoonCount / totalAssets) * 100) : 0,
      },
      {
        key: 'overdue',
        name: 'Overdue',
        value: overdueCount,
        color: STATUS_COLORS.overdue,
        dotClass: 'bg-red-600',
        textClass: 'text-red-700 dark:text-red-400',
        percent: totalAssets > 0 ? Math.round((overdueCount / totalAssets) * 100) : 0,
      },
      {
        key: 'unscheduled',
        name: 'Unscheduled',
        value: unscheduledCount,
        color: STATUS_COLORS.unscheduled,
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-600 dark:text-slate-400',
        percent: totalAssets > 0 ? Math.round((unscheduledCount / totalAssets) * 100) : 0,
      },
    ];

    const nonZeroSlices = statusSlices.filter((s) => s.value > 0);

    const sfg20Rows: TierBreakdownRow[] = tiersOrder.map((tier) => {
      const b = tierBuckets[tier];
      const sched = b.onSchedule + b.dueSoon + b.overdue;
      const tot = sched + b.unscheduled;
      const rate = sched > 0 ? Math.round(((b.onSchedule + b.dueSoon) / sched) * 100) : 100;
      return {
        label: tier,
        filterKey: tier,
        onSchedule: b.onSchedule,
        dueSoon: b.dueSoon,
        overdue: b.overdue,
        unscheduled: b.unscheduled,
        scheduledTotal: sched,
        total: tot,
        completionRate: rate,
      };
    });

    const buildingRows: TierBreakdownRow[] = Array.from(buildingMap.entries())
      .map(([name, b]) => {
        const sched = b.onSchedule + b.dueSoon + b.overdue;
        const tot = sched + b.unscheduled;
        const rate = sched > 0 ? Math.round(((b.onSchedule + b.dueSoon) / sched) * 100) : 100;
        return {
          label: name,
          filterKey: name.toUpperCase() === 'UNASSIGNED' ? 'UNASSIGNED' : name,
          onSchedule: b.onSchedule,
          dueSoon: b.dueSoon,
          overdue: b.overdue,
          unscheduled: b.unscheduled,
          scheduledTotal: sched,
          total: tot,
          completionRate: rate,
        };
      })
      .sort((a, b) => b.overdue - a.overdue || b.total - a.total)
      .slice(0, 8);

    const totalVelocity6m = monthBuckets.reduce((acc, m) => acc + m.total, 0);

    return {
      totalAssets,
      scheduledTotal,
      compliantCount,
      overdueCount,
      dueSoonCount,
      overallCompletionRate,
      statutoryCompletionRate,
      statutoryScheduled,
      recentCompletions30d,
      statusSlices,
      nonZeroSlices,
      sfg20Rows,
      buildingRows,
      monthBuckets,
      totalVelocity6m,
    };
  }, [assets]);

  const handleBarClick = (entry?: TierBreakdownRow) => {
    if (!entry) return;
    if (dimension === 'sfg20') {
      onFilterSFG(currentSFGFilter === entry.filterKey ? '' : entry.filterKey);
    } else if (dimension === 'building' && onFilterBuilding) {
      onFilterBuilding(currentBuildingFilter === entry.filterKey ? '' : entry.filterKey);
    }
  };

  if (analytics.totalAssets === 0) {
    return (
      <section
        id="maintenance-completion-kpi-chart"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-6 mb-4 text-center"
      >
        <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2.5">
          <BarChart3 className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Maintenance Completion Breakdown
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          Add or import equipment assets with PPM due dates to track real-time completion rates across SFG20 tiers and buildings.
        </p>
      </section>
    );
  }

  const rateToneClass =
    analytics.overallCompletionRate >= 90
      ? 'text-emerald-700 dark:text-emerald-400'
      : analytics.overallCompletionRate >= 75
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-rose-700 dark:text-rose-400';

  const activeBarRows = dimension === 'sfg20' ? analytics.sfg20Rows : analytics.buildingRows;

  return (
    <section
      id="maintenance-completion-kpi-chart"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs mb-4 overflow-hidden animate-fadeIn"
    >
      {/* Top Bar: Title, Headline KPI Readouts, and Dimension Switcher */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Maintenance Completion Rate Breakdown
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {analytics.compliantCount}/{analytics.scheduledTotal} Scheduled On-Time
            </span>
            {analytics.overdueCount > 0 ? (
              <span className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800/80 text-[11px] font-semibold text-rose-700 dark:text-rose-300 font-mono tabular-nums">
                <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 ppm-overdue-icon-pulse shrink-0" />
                <span>{analytics.overdueCount} Overdue</span>
              </span>
            ) : (
              <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>All Scheduled On Track</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live PPM schedule adherence across active physical plant. Click any chart slice or bar to filter the register.
          </p>
        </div>

        {/* Segmented Chart View Switcher */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 self-start xl:self-auto shrink-0"
          role="tablist"
          aria-label="Completion breakdown dimension"
        >
          <button
            id="kpi-chart-tab-sfg20"
            type="button"
            role="tab"
            aria-selected={dimension === 'sfg20'}
            onClick={() => setDimension('sfg20')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              dimension === 'sfg20'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>By SFG20 Tier</span>
          </button>

          <button
            id="kpi-chart-tab-building"
            type="button"
            role="tab"
            aria-selected={dimension === 'building'}
            onClick={() => setDimension('building')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              dimension === 'building'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>By Building</span>
          </button>

          <button
            id="kpi-chart-tab-velocity"
            type="button"
            role="tab"
            aria-selected={dimension === 'velocity'}
            onClick={() => setDimension('velocity')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              dimension === 'velocity'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>6-Month Trend</span>
          </button>
        </div>
      </div>

      {/* Main 12-Column Split: Donut Summary (Left) + Detailed Breakdown Chart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-slate-800">
        {/* LEFT PANEL: Completion Rate Donut & Clickable Status Ledger */}
        <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4">
          {/* Inline Micro-Metrics */}
          <div className="grid grid-cols-3 gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Overall Rate
              </div>
              <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${rateToneClass}`}>
                {analytics.overallCompletionRate}%
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Statutory Rate
              </div>
              <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-slate-900 dark:text-slate-100">
                {analytics.statutoryScheduled > 0 ? `${analytics.statutoryCompletionRate}%` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Done (30d)
              </div>
              <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-emerald-700 dark:text-emerald-400">
                {analytics.recentCompletions30d}
              </div>
            </div>
          </div>

          {/* Recharts Donut + Interactive Breakdown List */}
          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
            <div className="sm:col-span-6 relative h-[188px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.nonZeroSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={80}
                    paddingAngle={analytics.nonZeroSlices.length > 1 ? 2 : 0}
                    strokeWidth={0}
                    onClick={(_data, index) => {
                      const slice = analytics.nonZeroSlices[index];
                      if (!slice?.key) return;
                      onFilterDue(currentDueFilter === slice.key ? 'all' : slice.key);
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {analytics.nonZeroSlices.map((entry) => (
                      <Cell
                        key={entry.key}
                        fill={entry.color}
                        opacity={
                          currentDueFilter !== 'all' && currentDueFilter !== entry.key ? 0.35 : 1
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Metric Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className={`text-2xl font-bold font-mono tabular-nums leading-none ${rateToneClass}`}>
                  {analytics.overallCompletionRate}%
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1">
                  On Schedule
                </span>
              </div>
            </div>

            {/* Interactive Status Breakdown List */}
            <div className="sm:col-span-6 space-y-1.5">
              {analytics.statusSlices.map((slice) => {
                const isActive = currentDueFilter === slice.key;
                return (
                  <button
                    key={slice.key}
                    type="button"
                    onClick={() => onFilterDue(isActive ? 'all' : slice.key)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-100/70 dark:hover:bg-slate-800/80'
                    }`}
                    title={`Filter Asset Register by ${slice.name}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${slice.dotClass}`} />
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {slice.name}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                      <span className={`font-bold ${slice.textClass}`}>{slice.value}</span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 w-9 text-right">
                        {slice.percent}%
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: Stacked Bar Breakdown (SFG20 / Building) or 6-Month Completion Velocity */}
        <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {dimension === 'sfg20'
                  ? 'Completion Status by SFG20 Compliance Tier'
                  : dimension === 'building'
                  ? 'Completion Status by Building (Top Priority)'
                  : 'Logged PPM Completions (Trailing 6 Months)'}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {dimension === 'velocity'
                  ? `${analytics.totalVelocity6m} recorded service sign-offs across the last 6 months`
                  : 'Stacked physical asset status with on-time completion percentage'}
              </p>
            </div>

            {/* Compact Legend */}
            <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap">
              {dimension === 'velocity' ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                    Statutory
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                    Mandatory / Other
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                    On Schedule
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                    Due &le;30d
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                    Overdue
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="h-[228px] w-full">
            {dimension === 'velocity' ? (
              analytics.totalVelocity6m === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                  <CalendarCheck2 className="w-6 h-6 text-slate-400 mb-2" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    No Completed PPM Logs in the Last 6 Months
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-sm">
                    Use Mark PPM Done on any asset or contractor group to start tracking monthly completion velocity here.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.monthBuckets}
                    margin={{ top: 16, right: 12, left: -16, bottom: 4 }}
                    barCategoryGap="26%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<VelocityTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar
                      dataKey="statutory"
                      stackId="vel"
                      fill="#2563eb"
                      radius={[0, 0, 3, 3]}
                      maxBarSize={42}
                    />
                    <Bar
                      dataKey="operational"
                      stackId="vel"
                      fill="#16a34a"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={42}
                    >
                      <LabelList
                        dataKey="total"
                        position="top"
                        formatter={(val: unknown) => {
                          const num = Number(val);
                          return num > 0 ? String(num) : '';
                        }}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          fill: '#64748b',
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeBarRows}
                  margin={{ top: 20, right: 12, left: -14, bottom: 4 }}
                  barCategoryGap={dimension === 'sfg20' ? '30%' : '22%'}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <XAxis
                    dataKey="label"
                    tickFormatter={(v: string) =>
                      dimension === 'building' ? truncateAxisLabel(v, 13) : v
                    }
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<BreakdownBarTooltip />}
                    cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  />
                  <Bar
                    dataKey="onSchedule"
                    stackId="ppm"
                    fill={STATUS_COLORS.scheduled}
                    maxBarSize={48}
                    className="cursor-pointer"
                    onClick={(barData) => handleBarClick(barData?.payload as TierBreakdownRow | undefined)}
                  />
                  <Bar
                    dataKey="dueSoon"
                    stackId="ppm"
                    fill={STATUS_COLORS.due_30_days}
                    maxBarSize={48}
                    className="cursor-pointer"
                    onClick={(barData) => handleBarClick(barData?.payload as TierBreakdownRow | undefined)}
                  />
                  <Bar
                    dataKey="overdue"
                    stackId="ppm"
                    fill={STATUS_COLORS.overdue}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                    className="cursor-pointer"
                    onClick={(barData) => handleBarClick(barData?.payload as TierBreakdownRow | undefined)}
                  >
                    <LabelList
                      dataKey="completionRate"
                      position="top"
                      formatter={(val: unknown) => `${Number(val)}%`}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        fill: '#64748b',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Bottom Summary Footer Strip for SFG20 Quick Rates */}
          {dimension === 'sfg20' && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {analytics.sfg20Rows.map((row) => {
                const isSelected = currentSFGFilter === row.filterKey;
                return (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => handleBarClick(row)}
                    className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {row.label}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          row.completionRate >= 90
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.completionRate >= 75
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {row.completionRate}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.completionRate >= 90
                            ? 'bg-emerald-600'
                            : row.completionRate >= 75
                            ? 'bg-amber-500'
                            : 'bg-red-600'
                        }`}
                        style={{ width: `${row.completionRate}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {dimension === 'building' && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>Sorted by overdue priority then asset count</span>
              </span>
              <span className="font-mono tabular-nums">
                Showing {analytics.buildingRows.length}{' '}
                {analytics.buildingRows.length === 1 ? 'building' : 'buildings'}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

MaintenanceCompletionChart.displayName = 'MaintenanceCompletionChart';
