import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Grid3X3,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { MonthlyContractorGroup } from '../../utils/monthlyPpmSchedule';
import { FilteredMonthProjection } from './ppmScheduleTypes';

interface PpmTwelveMonthMatrixViewProps {
  months: FilteredMonthProjection[];
  selectedMonthId: string;
  selectedCompanyKey: string;
  onDrillDownCell: (companyKey: string, monthId: string) => void;
  onFocusCompany: (companyKey: string) => void;
  onSelectMonth: (monthId: string) => void;
}

interface MatrixCompanyRow {
  key: string;
  displayName: string;
  kind: MonthlyContractorGroup['kind'];
  tradeCategory: string;
  totalTasks12m: number;
  totalStatutory12m: number;
  totalOverdue12m: number;
  totalHours12m: number;
  activeMonthsCount: number;
  byMonth: Map<
    string,
    {
      taskCount: number;
      statutoryCount: number;
      mandatoryCount: number;
      overdueCount: number;
      hours: number;
    }
  >;
}

export const PpmTwelveMonthMatrixView: React.FC<PpmTwelveMonthMatrixViewProps> = React.memo(({
  months,
  selectedMonthId,
  selectedCompanyKey,
  onDrillDownCell,
  onFocusCompany,
  onSelectMonth,
}) => {
  const { rows, maxCellCount } = useMemo(() => {
    const rowMap = new Map<string, MatrixCompanyRow>();
    let maxCell = 1;

    for (const month of months) {
      for (const group of month.groups) {
        let row = rowMap.get(group.key);
        if (!row) {
          row = {
            key: group.key,
            displayName: group.displayName,
            kind: group.kind,
            tradeCategory: group.tradeCategory,
            totalTasks12m: 0,
            totalStatutory12m: 0,
            totalOverdue12m: 0,
            totalHours12m: 0,
            activeMonthsCount: 0,
            byMonth: new Map(),
          };
          rowMap.set(group.key, row);
        }

        row.byMonth.set(month.bucket.id, {
          taskCount: group.taskCount,
          statutoryCount: group.statutoryCount,
          mandatoryCount: group.mandatoryCount,
          overdueCount: group.overdueCount,
          hours: group.totalEstimatedHours,
        });

        row.totalTasks12m += group.taskCount;
        row.totalStatutory12m += group.statutoryCount;
        row.totalOverdue12m += group.overdueCount;
        row.totalHours12m = Math.round((row.totalHours12m + group.totalEstimatedHours) * 10) / 10;
        row.activeMonthsCount += 1;
        if (group.taskCount > maxCell) {
          maxCell = group.taskCount;
        }
      }
    }

    const sortedRows = Array.from(rowMap.values()).sort((a, b) => {
      const rank = (k: MonthlyContractorGroup['kind']) =>
        k === 'contractor' ? 0 : k === 'unlisted_contractor' ? 1 : k === 'in_house' ? 2 : 3;
      const rDiff = rank(a.kind) - rank(b.kind);
      if (rDiff !== 0) return rDiff;
      if (b.totalTasks12m !== a.totalTasks12m) return b.totalTasks12m - a.totalTasks12m;
      return a.displayName.localeCompare(b.displayName);
    });

    return { rows: sortedRows, maxCellCount: maxCell };
  }, [months]);

  const getCellStyle = (
    count: number,
    statutoryCount: number,
    overdueCount: number,
    isSelectedMonthCol: boolean
  ) => {
    if (count === 0) {
      return isSelectedMonthCol
        ? 'bg-blue-50/30 dark:bg-blue-950/20 text-slate-300 dark:text-slate-700'
        : 'bg-transparent text-slate-300 dark:text-slate-700';
    }

    const intensity = count / maxCellCount;

    if (overdueCount > 0) {
      return 'bg-red-100/90 dark:bg-red-950/70 text-red-900 dark:text-red-200 hover:bg-red-200/90 dark:hover:bg-red-900/80 ring-1 ring-inset ring-red-300/80 dark:ring-red-800/80';
    }

    if (statutoryCount > 0) {
      if (intensity >= 0.6) {
        return 'bg-rose-200/90 dark:bg-rose-900/70 text-rose-950 dark:text-rose-100 hover:bg-rose-300/90 dark:hover:bg-rose-900/90';
      }
      return 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 hover:bg-rose-200/80 dark:hover:bg-rose-900/70';
    }

    if (intensity >= 0.65) {
      return 'bg-blue-200/90 dark:bg-blue-900/70 text-blue-950 dark:text-blue-100 hover:bg-blue-300/90 dark:hover:bg-blue-800/80';
    }
    if (intensity >= 0.3) {
      return 'bg-blue-100/80 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 hover:bg-blue-200/80 dark:hover:bg-blue-900/70';
    }
    return 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 hover:bg-blue-100/70 dark:hover:bg-blue-950/60';
  };

  if (rows.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
        <Grid3X3 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
          No servicing companies match the current filters across 12 months
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Try clearing the search, building, or urgency triage filter to view the full annual matrix.
        </p>
      </div>
    );
  }

  return (
    <section
      id="ppm-12month-matrix-view"
      aria-label="12-month servicing company matrix"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Matrix Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/40">
        <div>
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              12-Month Servicing Company Matrix
            </h4>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              · {rows.length} {rows.length === 1 ? 'company' : 'companies'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Click any populated cell to jump straight to that company&apos;s monthly brief and sign-off list.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-200 dark:bg-red-900 border border-red-400/80 dark:border-red-700" />
            <span>Has Overdue</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-200 dark:bg-rose-900/80" />
            <span>Includes Statutory</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-blue-200 dark:bg-blue-900/80" />
            <span>Routine / Mandatory</span>
          </span>
        </div>
      </div>

      {/* Scrollable Heatmap Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <th className="sticky left-0 z-20 bg-white dark:bg-slate-900 py-2.5 pl-4 pr-3 font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 min-w-[230px]">
                Assigned Contractor / In-House Team
              </th>
              {months.map((m) => {
                const isSelectedCol = m.bucket.id === selectedMonthId;
                const yr = String(m.bucket.year).slice(-2);
                return (
                  <th
                    key={m.bucket.id}
                    className={`py-2 px-1.5 text-center border-r border-slate-100 dark:border-slate-800/80 min-w-[58px] ${
                      isSelectedCol
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMonth(m.bucket.id)}
                      className="w-full flex flex-col items-center cursor-pointer hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                      title={`Select ${m.bucket.fullLabel}`}
                    >
                      <span className="text-[11px] font-semibold">
                        {m.bucket.shortLabel}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {m.bucket.isCurrentMonth ? 'Now' : `'${yr}`}
                      </span>
                    </button>
                  </th>
                );
              })}
              <th className="py-2.5 pl-3 pr-4 text-right font-semibold text-slate-600 dark:text-slate-300 min-w-[92px] whitespace-nowrap">
                12m Total
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((row) => {
              const isFocused = selectedCompanyKey === row.key;
              return (
                <tr
                  key={row.key}
                  className={`transition-colors ${
                    isFocused
                      ? 'bg-blue-50/40 dark:bg-blue-950/25'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                  }`}
                >
                  {/* Sticky Company Name Column */}
                  <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 py-2.5 pl-4 pr-3 border-r border-slate-200 dark:border-slate-800 align-middle">
                    <button
                      type="button"
                      onClick={() => onFocusCompany(isFocused ? 'All' : row.key)}
                      className="w-full text-left flex items-start gap-2 group cursor-pointer"
                      title={
                        isFocused
                          ? 'Click to clear company filter'
                          : `Focus ${row.displayName} across 12 months`
                      }
                    >
                      <span className="mt-0.5 shrink-0">
                        {row.kind === 'contractor' ? (
                          <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        ) : row.kind === 'in_house' ? (
                          <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : row.kind === 'unassigned' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <Briefcase className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate max-w-[210px] transition-colors">
                          {row.displayName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[210px]">
                          {row.kind === 'in_house'
                            ? 'In-House Team'
                            : row.kind === 'unassigned'
                            ? 'Unassigned'
                            : row.tradeCategory}{' '}
                          · {row.activeMonthsCount} mos
                        </div>
                      </div>
                    </button>
                  </td>

                  {/* 12 Month Heat Cells */}
                  {months.map((m) => {
                    const cell = row.byMonth.get(m.bucket.id);
                    const count = cell?.taskCount || 0;
                    const stat = cell?.statutoryCount || 0;
                    const overdue = cell?.overdueCount || 0;
                    const hours = cell?.hours || 0;
                    const isSelectedCol = m.bucket.id === selectedMonthId;

                    return (
                      <td
                        key={`${row.key}-${m.bucket.id}`}
                        className={`p-1 border-r border-slate-100 dark:border-slate-800/80 text-center align-middle ${
                          isSelectedCol ? 'bg-blue-50/35 dark:bg-blue-950/20' : ''
                        }`}
                      >
                        {count > 0 ? (
                          <button
                            type="button"
                            onClick={() => onDrillDownCell(row.key, m.bucket.id)}
                            className={`w-full py-1.5 px-1 rounded-md font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center justify-center leading-none ${getCellStyle(
                              count,
                              stat,
                              overdue,
                              isSelectedCol
                            )}`}
                            title={`${row.displayName} · ${m.bucket.fullLabel}: ${count} tasks (${stat} Statutory, ${overdue} Overdue, ${hours.toFixed(1)}h)`}
                          >
                            <span className="text-xs font-bold">{count}</span>
                            {(overdue > 0 || stat > 0) && (
                              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-semibold">
                                {overdue > 0 ? (
                                  <>
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    <span>{overdue}</span>
                                  </>
                                ) : (
                                  <>
                                    <ShieldAlert className="w-2.5 h-2.5" />
                                    <span>{stat}</span>
                                  </>
                                )}
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-300 dark:text-slate-700 select-none">
                            ·
                          </span>
                        )}
                      </td>
                    );
                  })}

                  {/* Row 12-Month Summary */}
                  <td className="py-2.5 pl-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap align-middle">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {row.totalTasks12m}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {row.totalHours12m.toFixed(1)}h
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Monthly Totals Footer */}
          <tfoot>
            <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-950/60 font-mono tabular-nums">
              <td className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-950 py-2.5 pl-4 pr-3 font-sans font-semibold text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800">
                Monthly Total
              </td>
              {months.map((m) => {
                const isSelectedCol = m.bucket.id === selectedMonthId;
                return (
                  <td
                    key={`total-${m.bucket.id}`}
                    className={`py-2 px-1 text-center border-r border-slate-200/70 dark:border-slate-800/80 ${
                      isSelectedCol
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 font-bold'
                        : 'text-slate-800 dark:text-slate-200 font-semibold'
                    }`}
                  >
                    <div>{m.taskCount}</div>
                    <div className="text-[9px] text-slate-500 dark:text-slate-400 font-normal">
                      {m.totalEstimatedHours.toFixed(0)}h
                    </div>
                  </td>
                );
              })}
              <td className="py-2.5 pl-3 pr-4 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                <div>{months.reduce((s, m) => s + m.taskCount, 0)}</div>
                <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                  {months.reduce((s, m) => s + m.totalEstimatedHours, 0).toFixed(1)}h
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
});

PpmTwelveMonthMatrixView.displayName = 'PpmTwelveMonthMatrixView';
