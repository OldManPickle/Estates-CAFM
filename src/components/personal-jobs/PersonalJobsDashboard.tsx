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
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
} from 'lucide-react';
import {
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../../types';

export type PersonalJobDueFilter =
  | 'all'
  | 'overdue'
  | 'due_soon'
  | 'upcoming'
  | 'no_date';

interface PersonalJobsDashboardProps {
  jobs: PersonalJob[];
  stageFilter: 'all' | PersonalJobStage;
  priorityFilter: 'all' | PersonalJobPriority;
  dueFilter: PersonalJobDueFilter;
  buildingFilter: string;
  onFilterStage: (stage: 'all' | PersonalJobStage) => void;
  onFilterPriority: (priority: 'all' | PersonalJobPriority) => void;
  onFilterDue: (due: PersonalJobDueFilter) => void;
  onFilterBuilding: (building: string) => void;
}

type BreakdownDimension = 'priority' | 'due' | 'building';

interface StageSlice {
  key: PersonalJobStage;
  name: string;
  value: number;
  color: string;
  dotClass: string;
  textClass: string;
  percent: number;
}

interface StageStackedRow {
  label: string;
  filterKey: string;
  completed: number;
  ongoing: number;
  started: number;
  aware: number;
  total: number;
  openCount: number;
  completionRate: number;
  completionRateLabel: string;
}

interface DueWindowRow {
  key: 'overdue' | 'due_soon' | 'upcoming' | 'no_date' | 'completed';
  label: string;
  urgent: number;
  high: number;
  standard: number;
  total: number;
}

const STAGE_COLORS: Record<PersonalJobStage, string> = {
  completed: '#16a34a', // Emerald-600
  ongoing: '#d97706', // Amber-600
  started: '#2563eb', // Blue-600
  aware: '#64748b', // Slate-500
};

const PRIORITY_COLORS = {
  urgent: '#dc2626', // Red-600
  high: '#d97706', // Amber-600
  standard: '#2563eb', // Blue-600
} as const;

export function classifyPersonalJobDueStatus(
  job: PersonalJob,
  todayMs: number
): 'completed' | 'overdue' | 'due_soon' | 'upcoming' | 'no_date' {
  if (job.stage === 'completed') return 'completed';
  if (!job.dueDate) return 'no_date';
  const parsed = new Date(`${job.dueDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'no_date';
  const diffDays = Math.round((parsed.getTime() - todayMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 3) return 'due_soon';
  return 'upcoming';
}

function getTodayStartMs(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function truncateAxisLabel(label: string, maxLen = 14): string {
  if (label.length <= maxLen) return label;
  return `${label.slice(0, maxLen - 1)}…`;
}

const StageDonutTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: StageSlice }>;
}) => {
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
        <span>
          {item.value} {item.value === 1 ? 'job' : 'jobs'}
        </span>
        <span className="font-bold text-white">{item.percent}%</span>
      </div>
    </div>
  );
};

const StageStackedBarTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: StageStackedRow }>;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-slate-950/95 text-white p-3 rounded-lg border border-slate-700/90 shadow-xl text-xs min-w-[205px] pointer-events-none">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-slate-800">
        <span className="font-bold text-white truncate max-w-[140px]">{row.label}</span>
        <span
          className={`font-mono font-bold tabular-nums ${
            row.completionRate >= 70
              ? 'text-emerald-400'
              : row.completionRate >= 35
              ? 'text-sky-400'
              : 'text-amber-400'
          }`}
        >
          {row.completionRate}% Done
        </span>
      </div>
      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-emerald-500 inline-block" />
            Completed
          </span>
          <span className="font-semibold text-white">{row.completed}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
            Ongoing
          </span>
          <span className="font-semibold text-white">{row.ongoing}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-blue-500 inline-block" />
            Started
          </span>
          <span className="font-semibold text-white">{row.started}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-slate-400 inline-block" />
            Aware
          </span>
          <span className="font-semibold text-white">{row.aware}</span>
        </div>
      </div>
      <div className="mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
        <span>Total: {row.total}</span>
        <span className="text-sky-400">Click bar to filter</span>
      </div>
    </div>
  );
};

const DueWindowTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: DueWindowRow }>;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-slate-950/95 text-white p-3 rounded-lg border border-slate-700/90 shadow-xl text-xs min-w-[200px] pointer-events-none">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-2 border-b border-slate-800">
        <span className="font-bold text-white">{row.label}</span>
        <span className="font-mono font-bold tabular-nums text-sky-400">
          {row.total} {row.total === 1 ? 'Job' : 'Jobs'}
        </span>
      </div>
      <div className="space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-red-500 inline-block" />
            Urgent
          </span>
          <span className="font-semibold text-rose-300">{row.urgent}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" />
            High
          </span>
          <span className="font-semibold text-amber-300">{row.high}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-blue-500 inline-block" />
            Medium / Low
          </span>
          <span className="font-semibold text-white">{row.standard}</span>
        </div>
      </div>
      <div className="mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
        <span>Deadline pressure</span>
        <span className="text-sky-400">Click bar to filter</span>
      </div>
    </div>
  );
};

export const PersonalJobsDashboard: React.FC<PersonalJobsDashboardProps> = React.memo(
  ({
    jobs,
    stageFilter,
    priorityFilter,
    dueFilter,
    buildingFilter,
    onFilterStage,
    onFilterPriority,
    onFilterDue,
    onFilterBuilding,
  }) => {
    const [dimension, setDimension] = useState<BreakdownDimension>('priority');

    const analytics = useMemo(() => {
      const todayMs = getTodayStartMs();
      const stageCounts: Record<PersonalJobStage, number> = {
        aware: 0,
        started: 0,
        ongoing: 0,
        completed: 0,
      };

      const prioritiesOrder: PersonalJobPriority[] = ['Urgent', 'High', 'Medium', 'Low'];
      const priorityBuckets: Record<
        PersonalJobPriority,
        Record<PersonalJobStage, number>
      > = {
        Urgent: { aware: 0, started: 0, ongoing: 0, completed: 0 },
        High: { aware: 0, started: 0, ongoing: 0, completed: 0 },
        Medium: { aware: 0, started: 0, ongoing: 0, completed: 0 },
        Low: { aware: 0, started: 0, ongoing: 0, completed: 0 },
      };

      const dueBuckets: Record<
        DueWindowRow['key'],
        { urgent: number; high: number; standard: number }
      > = {
        overdue: { urgent: 0, high: 0, standard: 0 },
        due_soon: { urgent: 0, high: 0, standard: 0 },
        upcoming: { urgent: 0, high: 0, standard: 0 },
        no_date: { urgent: 0, high: 0, standard: 0 },
        completed: { urgent: 0, high: 0, standard: 0 },
      };

      const buildingMap = new Map<string, Record<PersonalJobStage, number>>();

      let overdueCount = 0;
      let dueSoonCount = 0;

      for (const job of jobs) {
        const stage = job.stage;
        if (stageCounts[stage] !== undefined) {
          stageCounts[stage] += 1;
        }

        const prio: PersonalJobPriority =
          job.priority === 'Urgent' ||
          job.priority === 'High' ||
          job.priority === 'Medium' ||
          job.priority === 'Low'
            ? job.priority
            : 'Medium';
        priorityBuckets[prio][stage] += 1;

        const dueStatus = classifyPersonalJobDueStatus(job, todayMs);
        if (dueStatus === 'overdue') overdueCount += 1;
        if (dueStatus === 'due_soon') dueSoonCount += 1;

        if (prio === 'Urgent') dueBuckets[dueStatus].urgent += 1;
        else if (prio === 'High') dueBuckets[dueStatus].high += 1;
        else dueBuckets[dueStatus].standard += 1;

        const bName = (job.linkedBuilding || '').trim() || 'General / Unlinked';
        let bRow = buildingMap.get(bName);
        if (!bRow) {
          bRow = { aware: 0, started: 0, ongoing: 0, completed: 0 };
          buildingMap.set(bName, bRow);
        }
        bRow[stage] += 1;
      }

      const totalJobs = jobs.length;
      const completedCount = stageCounts.completed;
      const openCount = totalJobs - completedCount;
      const inFlightCount = stageCounts.started + stageCounts.ongoing;
      const completionRate =
        totalJobs > 0 ? Math.round((completedCount / totalJobs) * 100) : 0;

      const stageSlices: StageSlice[] = [
        {
          key: 'completed',
          name: 'Completed',
          value: stageCounts.completed,
          color: STAGE_COLORS.completed,
          dotClass: 'bg-emerald-600',
          textClass: 'text-emerald-700 dark:text-emerald-400',
          percent: totalJobs > 0 ? Math.round((stageCounts.completed / totalJobs) * 100) : 0,
        },
        {
          key: 'ongoing',
          name: 'Ongoing',
          value: stageCounts.ongoing,
          color: STAGE_COLORS.ongoing,
          dotClass: 'bg-amber-600',
          textClass: 'text-amber-700 dark:text-amber-400',
          percent: totalJobs > 0 ? Math.round((stageCounts.ongoing / totalJobs) * 100) : 0,
        },
        {
          key: 'started',
          name: 'Started',
          value: stageCounts.started,
          color: STAGE_COLORS.started,
          dotClass: 'bg-blue-600',
          textClass: 'text-blue-700 dark:text-blue-400',
          percent: totalJobs > 0 ? Math.round((stageCounts.started / totalJobs) * 100) : 0,
        },
        {
          key: 'aware',
          name: 'Aware',
          value: stageCounts.aware,
          color: STAGE_COLORS.aware,
          dotClass: 'bg-slate-500',
          textClass: 'text-slate-600 dark:text-slate-400',
          percent: totalJobs > 0 ? Math.round((stageCounts.aware / totalJobs) * 100) : 0,
        },
      ];

      const nonZeroSlices = stageSlices.filter((s) => s.value > 0);

      const priorityRows: StageStackedRow[] = prioritiesOrder.map((prio) => {
        const b = priorityBuckets[prio];
        const total = b.aware + b.started + b.ongoing + b.completed;
        const open = total - b.completed;
        const rate = total > 0 ? Math.round((b.completed / total) * 100) : 0;
        return {
          label: prio,
          filterKey: prio,
          completed: b.completed,
          ongoing: b.ongoing,
          started: b.started,
          aware: b.aware,
          total,
          openCount: open,
          completionRate: rate,
          completionRateLabel: total > 0 ? `${rate}%` : '',
        };
      });

      const dueRows: DueWindowRow[] = (
        [
          { key: 'overdue', label: 'Overdue' },
          { key: 'due_soon', label: 'Due ≤3d' },
          { key: 'upcoming', label: 'Upcoming' },
          { key: 'no_date', label: 'No Date' },
          { key: 'completed', label: 'Completed' },
        ] as const
      ).map((item) => {
        const b = dueBuckets[item.key];
        return {
          key: item.key,
          label: item.label,
          urgent: b.urgent,
          high: b.high,
          standard: b.standard,
          total: b.urgent + b.high + b.standard,
        };
      });

      const buildingRows: StageStackedRow[] = Array.from(buildingMap.entries())
        .map(([name, b]) => {
          const total = b.aware + b.started + b.ongoing + b.completed;
          const open = total - b.completed;
          const rate = total > 0 ? Math.round((b.completed / total) * 100) : 0;
          return {
            label: name,
            filterKey: name === 'General / Unlinked' ? '__UNLINKED__' : name,
            completed: b.completed,
            ongoing: b.ongoing,
            started: b.started,
            aware: b.aware,
            total,
            openCount: open,
            completionRate: rate,
            completionRateLabel: total > 0 ? `${rate}%` : '',
          };
        })
        .sort((a, b) => b.openCount - a.openCount || b.total - a.total)
        .slice(0, 7);

      return {
        totalJobs,
        completedCount,
        openCount,
        inFlightCount,
        overdueCount,
        dueSoonCount,
        completionRate,
        stageSlices,
        nonZeroSlices,
        priorityRows,
        dueRows,
        buildingRows,
      };
    }, [jobs]);

    if (analytics.totalJobs === 0) {
      return null;
    }

    const rateToneClass =
      analytics.completionRate >= 70
        ? 'text-emerald-700 dark:text-emerald-400'
        : analytics.completionRate >= 35
        ? 'text-blue-700 dark:text-blue-400'
        : analytics.overdueCount > 0
        ? 'text-rose-700 dark:text-rose-400'
        : 'text-slate-900 dark:text-slate-100';

    const handleStackedBarClick = (entry?: StageStackedRow) => {
      if (!entry) return;
      if (dimension === 'priority') {
        const key = entry.filterKey as PersonalJobPriority;
        onFilterPriority(priorityFilter === key ? 'all' : key);
      } else if (dimension === 'building') {
        onFilterBuilding(buildingFilter === entry.filterKey ? '' : entry.filterKey);
      }
    };

    const handleDueBarClick = (entry?: DueWindowRow) => {
      if (!entry) return;
      if (entry.key === 'completed') {
        onFilterDue('all');
        onFilterStage(stageFilter === 'completed' ? 'all' : 'completed');
      } else {
        if (stageFilter === 'completed') {
          onFilterStage('all');
        }
        onFilterDue(dueFilter === entry.key ? 'all' : entry.key);
      }
    };

    const activeStackedRows =
      dimension === 'priority' ? analytics.priorityRows : analytics.buildingRows;

    const urgentDeadlineCount = analytics.overdueCount + analytics.dueSoonCount;

    return (
      <section
        id="personal-jobs-kpi-dashboard"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden animate-fadeIn"
      >
        {/* Top Bar: Title, Headline KPI Readouts, and Dimension Switcher */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                My Jobs Progress Breakdown
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {analytics.completedCount}/{analytics.totalJobs} Completed
              </span>
              {analytics.overdueCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (stageFilter === 'completed') onFilterStage('all');
                    onFilterDue(dueFilter === 'overdue' ? 'all' : 'overdue');
                  }}
                  className="ppm-overdue-pulse inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800/80 text-[11px] font-semibold text-rose-700 dark:text-rose-300 font-mono tabular-nums cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-950 transition-colors"
                  title="Click to filter overdue personal jobs"
                >
                  <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 ppm-overdue-icon-pulse shrink-0" />
                  <span>{analytics.overdueCount} Overdue</span>
                </button>
              ) : analytics.dueSoonCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (stageFilter === 'completed') onFilterStage('all');
                    onFilterDue(dueFilter === 'due_soon' ? 'all' : 'due_soon');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-[11px] font-semibold text-amber-700 dark:text-amber-300 font-mono tabular-nums cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-950 transition-colors"
                  title="Click to filter jobs due within 3 days"
                >
                  <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{analytics.dueSoonCount} Due ≤3d</span>
                </button>
              ) : (
                <span className="compliance-status-badge inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {analytics.openCount === 0 ? 'All Jobs Completed' : 'All Open On Track'}
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Visual workload overview across stages, priorities, and due dates. Click any slice or bar to filter the board.
            </p>
          </div>

          {/* Segmented Chart View Switcher */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 self-start xl:self-auto shrink-0"
            role="tablist"
            aria-label="My jobs breakdown dimension"
          >
            <button
              id="my-jobs-chart-tab-priority"
              type="button"
              role="tab"
              aria-selected={dimension === 'priority'}
              onClick={() => setDimension('priority')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                dimension === 'priority'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Flag className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>By Priority</span>
            </button>

            <button
              id="my-jobs-chart-tab-due"
              type="button"
              role="tab"
              aria-selected={dimension === 'due'}
              onClick={() => setDimension('due')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                dimension === 'due'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>By Due Window</span>
            </button>

            <button
              id="my-jobs-chart-tab-building"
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
          </div>
        </div>

        {/* Main 12-Column Split: Donut Summary (Left) + Detailed Breakdown Chart (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-slate-800">
          {/* LEFT PANEL: Completion Rate Donut & Clickable Stage Ledger */}
          <div className="lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4">
            {/* Inline Micro-Metrics */}
            <div className="grid grid-cols-3 gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Completion Rate
                </div>
                <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${rateToneClass}`}>
                  {analytics.completionRate}%
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  In Progress
                </div>
                <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-blue-700 dark:text-blue-400">
                  {analytics.inFlightCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Due ≤3d / Late
                </div>
                <div
                  className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    analytics.overdueCount > 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : analytics.dueSoonCount > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {urgentDeadlineCount}
                </div>
              </div>
            </div>

            {/* Recharts Donut + Interactive Stage Breakdown List */}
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
                        onFilterStage(stageFilter === slice.key ? 'all' : slice.key);
                      }}
                      className="cursor-pointer outline-none"
                    >
                      {analytics.nonZeroSlices.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={entry.color}
                          opacity={
                            stageFilter !== 'all' && stageFilter !== entry.key ? 0.35 : 1
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<StageDonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Metric Readout */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span
                    className={`text-2xl font-bold font-mono tabular-nums leading-none ${rateToneClass}`}
                  >
                    {analytics.completionRate}%
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1">
                    Completed
                  </span>
                </div>
              </div>

              {/* Interactive Stage Breakdown List */}
              <div className="sm:col-span-6 space-y-1.5">
                {analytics.stageSlices.map((slice) => {
                  const isActive = stageFilter === slice.key;
                  return (
                    <button
                      key={slice.key}
                      type="button"
                      onClick={() => onFilterStage(isActive ? 'all' : slice.key)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700'
                          : 'bg-slate-50/70 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-100/70 dark:hover:bg-slate-800/80'
                      }`}
                      title={`Filter My Jobs by ${slice.name}`}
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

          {/* RIGHT PANEL: Stacked Bar Breakdown (Priority / Due Window / Building) */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {dimension === 'priority'
                    ? 'Job Progress by Priority Level'
                    : dimension === 'due'
                    ? 'Deadline Pressure by Due Window'
                    : 'Job Workload by Linked Building'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {dimension === 'due'
                    ? 'Priority mix across overdue, upcoming, and completed jobs'
                    : 'Stacked job stages with completion percentage per group'}
                </p>
              </div>

              {/* Compact Legend */}
              <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap">
                {dimension === 'due' ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                      Urgent
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                      High
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                      Medium / Low
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                      Completed
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                      Ongoing
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" />
                      Started
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" />
                      Aware
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="h-[228px] w-full">
              {dimension === 'due' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.dueRows}
                    margin={{ top: 20, right: 12, left: -14, bottom: 4 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                    />
                    <XAxis
                      dataKey="label"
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
                      content={<DueWindowTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar
                      dataKey="urgent"
                      stackId="due"
                      fill={PRIORITY_COLORS.urgent}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleDueBarClick(barData?.payload as DueWindowRow | undefined)
                      }
                    />
                    <Bar
                      dataKey="high"
                      stackId="due"
                      fill={PRIORITY_COLORS.high}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleDueBarClick(barData?.payload as DueWindowRow | undefined)
                      }
                    />
                    <Bar
                      dataKey="standard"
                      stackId="due"
                      fill={PRIORITY_COLORS.standard}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleDueBarClick(barData?.payload as DueWindowRow | undefined)
                      }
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
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeStackedRows}
                    margin={{ top: 20, right: 12, left: -14, bottom: 4 }}
                    barCategoryGap={dimension === 'priority' ? '28%' : '22%'}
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
                      content={<StageStackedBarTooltip />}
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                    />
                    <Bar
                      dataKey="completed"
                      stackId="jobs"
                      fill={STAGE_COLORS.completed}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleStackedBarClick(barData?.payload as StageStackedRow | undefined)
                      }
                    />
                    <Bar
                      dataKey="ongoing"
                      stackId="jobs"
                      fill={STAGE_COLORS.ongoing}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleStackedBarClick(barData?.payload as StageStackedRow | undefined)
                      }
                    />
                    <Bar
                      dataKey="started"
                      stackId="jobs"
                      fill={STAGE_COLORS.started}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleStackedBarClick(barData?.payload as StageStackedRow | undefined)
                      }
                    />
                    <Bar
                      dataKey="aware"
                      stackId="jobs"
                      fill={STAGE_COLORS.aware}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={46}
                      className="cursor-pointer"
                      onClick={(barData) =>
                        handleStackedBarClick(barData?.payload as StageStackedRow | undefined)
                      }
                    >
                      <LabelList
                        dataKey="completionRateLabel"
                        position="top"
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

            {/* Bottom Summary Footer Strip for Priority Quick Rates */}
            {dimension === 'priority' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {analytics.priorityRows.map((row) => {
                  const isSelected = priorityFilter === row.filterKey;
                  return (
                    <button
                      key={row.label}
                      type="button"
                      onClick={() => handleStackedBarClick(row)}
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
                        <span className="font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300">
                          {row.completed}/{row.total}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            row.total === 0
                              ? 'bg-slate-300 dark:bg-slate-600'
                              : row.completionRate >= 70
                              ? 'bg-emerald-600'
                              : row.completionRate >= 35
                              ? 'bg-blue-600'
                              : 'bg-amber-500'
                          }`}
                          style={{ width: `${row.total > 0 ? row.completionRate : 0}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bottom Summary Footer Strip for Due Window */}
            {dimension === 'due' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>Click any due window bar to filter open or completed jobs</span>
                </span>
                <span className="font-mono tabular-nums">
                  {analytics.openCount} open · {analytics.completedCount} done
                </span>
              </div>
            )}

            {/* Bottom Summary Footer Strip for Building */}
            {dimension === 'building' && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>Sorted by open job count then total workload</span>
                </span>
                <span className="font-mono tabular-nums">
                  Showing {analytics.buildingRows.length}{' '}
                  {analytics.buildingRows.length === 1 ? 'location' : 'locations'}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }
);

PersonalJobsDashboard.displayName = 'PersonalJobsDashboard';
