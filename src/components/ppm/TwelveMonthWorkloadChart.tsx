import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { FilteredMonthProjection } from './ppmScheduleTypes';

interface TwelveMonthWorkloadChartProps {
  months: FilteredMonthProjection[];
  selectedMonthId: string;
  onSelectMonth: (monthId: string) => void;
  hasActiveFilters: boolean;
}

export const TwelveMonthWorkloadChart: React.FC<TwelveMonthWorkloadChartProps> = React.memo(({
  months,
  selectedMonthId,
  onSelectMonth,
  hasActiveFilters,
}) => {
  const [hoveredMonthId, setHoveredMonthId] = useState<string | null>(null);

  const { maxTasks, peakMonthId, total12mTasks, total12mStatutory, total12mOverdue } = useMemo(() => {
    let max = 0;
    let peakId = '';
    let tasksSum = 0;
    let statSum = 0;
    let overdueSum = 0;

    for (const m of months) {
      tasksSum += m.taskCount;
      statSum += m.statutoryCount;
      overdueSum += m.overdueCount;
      if (m.taskCount > max) {
        max = m.taskCount;
        peakId = m.bucket.id;
      }
    }

    return {
      maxTasks: Math.max(max, 1),
      peakMonthId: max > 0 ? peakId : '',
      total12mTasks: tasksSum,
      total12mStatutory: statSum,
      total12mOverdue: overdueSum,
    };
  }, [months]);

  const inspectedMonth = useMemo(() => {
    const targetId = hoveredMonthId || selectedMonthId;
    return months.find((m) => m.bucket.id === targetId) || months[0] || null;
  }, [months, hoveredMonthId, selectedMonthId]);

  if (months.length === 0) return null;

  const rangeLabel = `${months[0].bucket.shortYearLabel} – ${months[months.length - 1].bucket.shortYearLabel}`;

  return (
    <section
      id="ppm-12month-workload-chart"
      aria-label="Rolling 12-month PPM workload and compliance chart"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
    >
      {/* Chart Header & Inline Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
            <BarChart3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Rolling 12-Month Compliance Workload</span>
          </div>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {rangeLabel}
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums hidden sm:inline">
            {total12mTasks} {hasActiveFilters ? 'filtered' : 'total'} tasks ({total12mStatutory} Statutory)
          </span>
        </div>

        {/* Semantic Legend (Color + Text Label, Zero Pills) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 dark:bg-rose-500 shrink-0" aria-hidden="true" />
            <span>Statutory</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 dark:bg-amber-400 shrink-0" aria-hidden="true" />
            <span>Mandatory</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-500 shrink-0" aria-hidden="true" />
            <span>Discretionary</span>
          </span>
          {total12mOverdue > 0 && (
            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Overdue Flag</span>
            </span>
          )}
        </div>
      </div>

      {/* 12 Interactive Stacked Bar Columns */}
      <div className="mt-4 overflow-x-auto pb-1">
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 sm:gap-2 min-w-[540px] sm:min-w-0">
          {months.map((item) => {
            const isSelected = item.bucket.id === selectedMonthId;
            const isPeak = item.bucket.id === peakMonthId && item.taskCount > 0;
            const yearTwoDigit = String(item.bucket.year).slice(-2);

            const totalHeightPct =
              item.taskCount > 0
                ? Math.max(12, Math.round((item.taskCount / maxTasks) * 100))
                : 0;

            const statShare = item.taskCount > 0 ? (item.statutoryCount / item.taskCount) * 100 : 0;
            const mandShare = item.taskCount > 0 ? (item.mandatoryCount / item.taskCount) * 100 : 0;
            const discShare = Math.max(0, 100 - statShare - mandShare);

            return (
              <button
                key={item.bucket.id}
                id={`ppm-month-tile-${item.bucket.id}`}
                type="button"
                onClick={() => onSelectMonth(item.bucket.id)}
                onMouseEnter={() => setHoveredMonthId(item.bucket.id)}
                onMouseLeave={() => setHoveredMonthId((curr) => (curr === item.bucket.id ? null : curr))}
                onFocus={() => setHoveredMonthId(item.bucket.id)}
                onBlur={() => setHoveredMonthId((curr) => (curr === item.bucket.id ? null : curr))}
                aria-pressed={isSelected}
                aria-label={`${item.bucket.fullLabel}: ${item.taskCount} tasks, ${item.statutoryCount} statutory, ${item.mandatoryCount} mandatory, ${item.overdueCount} overdue`}
                className={`group flex flex-col items-center rounded-lg border px-1.5 pt-2 pb-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-600 dark:border-blue-500'
                    : item.bucket.isCurrentMonth
                    ? 'bg-slate-50/80 dark:bg-slate-800/40 border-blue-200 dark:border-blue-900/70 hover:bg-blue-50/40 dark:hover:bg-slate-800/80'
                    : 'bg-slate-50/40 dark:bg-slate-950/40 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Top Status Slot: Overdue Flag or Task Count */}
                <div className="h-5 flex items-center justify-center gap-1 w-full">
                  {item.overdueCount > 0 ? (
                    <span
                      className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold tabular-nums text-red-700 dark:text-red-400"
                      title={`${item.overdueCount} overdue tasks`}
                    >
                      <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                      <span>{item.overdueCount}</span>
                    </span>
                  ) : isPeak ? (
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      Peak
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-600">
                      {item.servicingCompaniesCount > 0 ? `${item.servicingCompaniesCount}co` : '—'}
                    </span>
                  )}
                </div>

                {/* Stacked Bar Track */}
                <div className="w-full max-w-[34px] h-24 sm:h-28 flex items-end justify-center my-1">
                  {item.taskCount > 0 ? (
                    <div
                      className={`w-full rounded-t-md overflow-hidden flex flex-col-reverse transition-transform duration-150 group-hover:scale-y-[1.03] origin-bottom ${
                        isSelected
                          ? 'ring-2 ring-blue-600/40 dark:ring-blue-400/50'
                          : ''
                      }`}
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {item.statutoryCount > 0 && (
                        <div
                          className="w-full bg-rose-500 dark:bg-rose-500"
                          style={{ height: `${statShare}%`, minHeight: '3px' }}
                        />
                      )}
                      {item.mandatoryCount > 0 && (
                        <div
                          className="w-full bg-amber-500 dark:bg-amber-400"
                          style={{ height: `${mandShare}%`, minHeight: '3px' }}
                        />
                      )}
                      {item.discretionaryCount > 0 && (
                        <div
                          className="w-full bg-slate-400 dark:bg-slate-500"
                          style={{ height: `${discShare}%`, minHeight: '3px' }}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="w-full h-[2px] rounded-full bg-slate-200 dark:bg-slate-800" />
                  )}
                </div>

                {/* Numeric Task Total */}
                <div
                  className={`text-xs sm:text-sm font-bold font-mono tabular-nums leading-tight ${
                    isSelected
                      ? 'text-blue-800 dark:text-blue-300'
                      : item.taskCount === 0
                      ? 'text-slate-400 dark:text-slate-600'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.taskCount}
                </div>

                {/* Month Label */}
                <div className="mt-0.5 flex items-center justify-center gap-1 whitespace-nowrap">
                  <span
                    className={`text-[11px] font-semibold tracking-tight ${
                      isSelected
                        ? 'text-blue-700 dark:text-blue-300'
                        : item.bucket.isCurrentMonth
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.bucket.shortLabel}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 hidden xl:inline">
                    &apos;{yearTwoDigit}
                  </span>
                </div>

                {/* Current Month Marker */}
                <div className="h-3.5 flex items-center justify-center mt-0.5">
                  {item.bucket.isCurrentMonth ? (
                    <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                      Now
                    </span>
                  ) : isSelected ? (
                    <span className="w-4 h-0.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Inspected Month Readout Footer */}
      {inspectedMonth && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-slate-900 dark:text-white">
              {inspectedMonth.bucket.fullLabel}
            </span>
            {hoveredMonthId && hoveredMonthId !== selectedMonthId && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                (Click bar to open)
              </span>
            )}
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {inspectedMonth.taskCount} {inspectedMonth.taskCount === 1 ? 'task' : 'tasks'}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-rose-700 dark:text-rose-400 font-medium">
              {inspectedMonth.statutoryCount} Statutory
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-medium">
              {inspectedMonth.mandatoryCount} Mandatory
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {inspectedMonth.discretionaryCount} Discretionary
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>
              {inspectedMonth.servicingCompaniesCount}{' '}
              {inspectedMonth.servicingCompaniesCount === 1 ? 'company' : 'companies'}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span>{inspectedMonth.totalEstimatedHours.toFixed(1)}h est.</span>
            {inspectedMonth.overdueCount > 0 && (
              <>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                <span className="text-red-700 dark:text-red-400 font-semibold">
                  {inspectedMonth.overdueCount} overdue
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
});

TwelveMonthWorkloadChart.displayName = 'TwelveMonthWorkloadChart';
