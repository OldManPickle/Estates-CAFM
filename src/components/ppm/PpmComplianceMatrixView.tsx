import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Grid3X3,
  Presentation,
  Search,
  X,
} from 'lucide-react';
import type { AssetItem } from '../../types';
import type { FilteredMonthProjection } from './ppmScheduleTypes';
import {
  buildComplianceMatrixRows,
  type ComplianceMatrixCell,
  type ComplianceMatrixGroupBy,
} from '../../utils/uxSprintHelpers';

interface PpmComplianceMatrixViewProps {
  months: FilteredMonthProjection[];
  currentMonthId: string;
  onCompletePpmAsset?: (
    asset: AssetItem,
    defaultPerformedBy?: string,
    scheduledMonth?: string,
    groupLabel?: string,
    regimeId?: string
  ) => void;
  onCompletePpmMonthBatch?: (
    assets: AssetItem[],
    monthLabel: string,
    monthId?: string
  ) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onOpenBoardPack?: () => void;
}

export const PpmComplianceMatrixView: React.FC<PpmComplianceMatrixViewProps> = ({
  months,
  currentMonthId,
  onCompletePpmAsset,
  onCompletePpmMonthBatch,
  onOpenAssetPassport,
  onOpenBoardPack,
}) => {
  const [groupBy, setGroupBy] = useState<ComplianceMatrixGroupBy>('building');
  const [statutoryOnly, setStatutoryOnly] = useState(false);
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRowKeys, setExpandedRowKeys] = useState<Record<string, boolean>>({});
  const [selectedCell, setSelectedCell] = useState<{
    rowLabel: string;
    subLabel?: string;
    cell: ComplianceMatrixCell;
  } | null>(null);

  const matrix = useMemo(
    () =>
      buildComplianceMatrixRows(months, {
        groupBy,
        statutoryOnly,
        exceptionsOnly,
        searchQuery,
      }),
    [months, groupBy, statutoryOnly, exceptionsOnly, searchQuery]
  );

  // Auto-expand the first row if user hasn't toggled anything yet
  const isRowExpanded = (key: string, idx: number): boolean => {
    if (key in expandedRowKeys) return Boolean(expandedRowKeys[key]);
    return idx === 0;
  };

  const toggleRow = (key: string, idx: number) => {
    const currently = isRowExpanded(key, idx);
    setExpandedRowKeys((prev) => ({ ...prev, [key]: !currently }));
  };

  const renderCellPill = (
    cell: ComplianceMatrixCell | undefined,
    rowLabel: string,
    subLabel?: string
  ) => {
    if (!cell || cell.totalTasks === 0) {
      return <span className="text-[#D1D5DB] dark:text-slate-700 text-xs">—</span>;
    }

    const isSelected =
      selectedCell?.rowLabel === rowLabel &&
      selectedCell?.subLabel === subLabel &&
      selectedCell?.cell.monthId === cell.monthId;

    const baseBtn = `inline-flex items-center justify-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
      isSelected ? 'ring-2 ring-[#111827] ring-offset-1' : ''
    }`;

    if (cell.state === 'overdue') {
      return (
        <button
          type="button"
          onClick={() => setSelectedCell({ rowLabel, subLabel, cell })}
          className={`${baseBtn} bg-red-50 text-red-700 border border-red-200 hover:bg-red-100`}
          title={`${cell.overdueCount} overdue of ${cell.totalTasks} scheduled in ${cell.monthLabel}`}
        >
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span className="font-mono tabular-nums">{cell.overdueCount} Overdue</span>
        </button>
      );
    }

    if (cell.state === 'due_soon') {
      return (
        <button
          type="button"
          onClick={() => setSelectedCell({ rowLabel, subLabel, cell })}
          className={`${baseBtn} bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100`}
          title={`${cell.dueSoonCount} due within 30 days in ${cell.monthLabel}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span className="font-mono tabular-nums">{cell.dueSoonCount} Due</span>
        </button>
      );
    }

    if (cell.state === 'completed') {
      return (
        <button
          type="button"
          onClick={() => setSelectedCell({ rowLabel, subLabel, cell })}
          className={`${baseBtn} w-6 h-6 p-0 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100`}
          title={`${cell.completedCount} completed in ${cell.monthLabel}`}
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => setSelectedCell({ rowLabel, subLabel, cell })}
        className={`${baseBtn} bg-[#F8F9FA] dark:bg-slate-800 text-[#4B5563] dark:text-slate-300 border border-[#E5E7EB] dark:border-slate-700 hover:bg-gray-100`}
        title={`${cell.totalTasks} scheduled in ${cell.monthLabel}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF] shrink-0" />
        <span className="font-mono tabular-nums">{cell.totalTasks}</span>
      </button>
    );
  };

  return (
    <section
      id="ppm-compliance-heatmap-matrix"
      aria-label="12-month visual PPM compliance matrix"
      className="space-y-4"
    >
      {/* Top Control Strip (Group By + Statutory Only + Exceptions Only + Search + Export Board Pack) */}
      <div className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 text-xs text-[#6B7280]">
            <span className="font-medium mr-1">Group by:</span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700">
              {(
                [
                  { id: 'building' as const, label: 'Building' },
                  { id: 'asset_group' as const, label: 'Asset Group' },
                  { id: 'contractor' as const, label: 'Contractor' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-matrix-groupby={opt.id}
                  onClick={() => {
                    setGroupBy(opt.id);
                    setExpandedRowKeys({});
                    setSelectedCell(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    groupBy === opt.id
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            id="matrix-statutory-only-toggle"
            type="button"
            role="switch"
            aria-checked={statutoryOnly}
            onClick={() => setStatutoryOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              statutoryOnly
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F8F9FA]'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500" />
            <span>Statutory SFG20 Only</span>
          </button>

          <button
            id="matrix-exceptions-only-toggle"
            type="button"
            role="switch"
            aria-checked={exceptionsOnly}
            onClick={() => setExceptionsOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              exceptionsOnly
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F8F9FA]'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Exceptions Only</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assets, buildings…"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-800 text-xs text-[#111827] dark:text-white placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#111827] w-48"
            />
          </div>

          {onOpenBoardPack && (
            <button
              id="matrix-export-board-pack-btn"
              type="button"
              onClick={onOpenBoardPack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>Export Board Pack</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Card Calm Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl p-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB] dark:divide-slate-800">
        <div className="pt-1 lg:pt-0 lg:pr-4">
          <div className="text-xs text-[#6B7280]">Statutory On-Time</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
            {matrix.statutoryOnTimePct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">SFG20 Red &amp; Statutory regimes</div>
        </div>
        <div className="pt-2 lg:pt-0 lg:px-4">
          <div className="text-xs text-[#6B7280]">Overdue SFG20</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
            {matrix.overdueStatutoryCount}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5 inline-flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                matrix.overdueStatutoryCount > 0 ? 'bg-red-500' : 'bg-emerald-500'
              }`}
            />
            <span>{matrix.overdueStatutoryCount > 0 ? 'Red exceptions' : 'All statutory clear'}</span>
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:px-4">
          <div className="text-xs text-[#6B7280]">Due Next 30 Days</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
            {matrix.dueNext30DaysCount}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Amber upcoming</span>
          </div>
        </div>
        <div className="pt-2 lg:pt-0 lg:pl-4">
          <div className="text-xs text-[#6B7280]">Scheduled Remaining</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#111827] dark:text-white">
            {matrix.scheduledRemainingCount}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5">Across 12-month horizon</div>
        </div>
      </div>

      {/* Selected Cell Action Popover Card */}
      {selectedCell && (
        <div
          id="ppm-matrix-cell-popover"
          className="bg-white dark:bg-slate-900 border border-[#111827]/20 dark:border-slate-700 rounded-xl shadow-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-bold text-[#111827] dark:text-white">
                {selectedCell.subLabel ? `${selectedCell.subLabel} · ` : ''}
                {selectedCell.rowLabel}
              </h4>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#F8F9FA] border border-[#E5E7EB] text-[#111827]">
                {selectedCell.cell.monthLabel}
              </span>
              {selectedCell.cell.overdueCount > 0 && (
                <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                  {selectedCell.cell.overdueCount} Overdue
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280] truncate">
              {selectedCell.cell.uniqueAssets.length} asset
              {selectedCell.cell.uniqueAssets.length === 1 ? '' : 's'} ·{' '}
              {selectedCell.cell.contractorNames.slice(0, 2).join(', ') || 'In-House Team'} ·{' '}
              {selectedCell.cell.totalTasks} scheduled task
              {selectedCell.cell.totalTasks === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onCompletePpmMonthBatch && selectedCell.cell.uniqueAssets.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  onCompletePpmMonthBatch(
                    selectedCell.cell.uniqueAssets,
                    selectedCell.cell.monthLabel,
                    selectedCell.cell.monthId
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark Group PPM Done</span>
              </button>
            )}
            {onCompletePpmAsset && selectedCell.cell.uniqueAssets.length === 1 && (
              <button
                type="button"
                onClick={() =>
                  onCompletePpmAsset(
                    selectedCell.cell.uniqueAssets[0],
                    selectedCell.cell.contractorNames[0],
                    selectedCell.cell.monthId,
                    selectedCell.rowLabel,
                    selectedCell.cell.entries[0]?.task.regime_id
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark PPM Done</span>
              </button>
            )}
            {selectedCell.cell.uniqueAssets[0] && (
              <button
                type="button"
                onClick={() => onOpenAssetPassport(selectedCell.cell.uniqueAssets[0])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#111827] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#6B7280]" />
                <span>Open Asset 360°</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
              aria-label="Close cell details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 12-Month Visual Matrix Table */}
      {matrix.rows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl p-10 text-center">
          <Grid3X3 className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-[#111827] dark:text-white">
            No PPM schedules match the active matrix filters
          </h4>
          <p className="text-xs text-[#6B7280] mt-1">
            Turn off &ldquo;Exceptions Only&rdquo; or &ldquo;Statutory SFG20 Only&rdquo; to inspect the full 12-month schedule.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900">
                  <th className="sticky left-0 z-20 bg-white dark:bg-slate-900 py-3 pl-4 pr-3 font-semibold text-[#111827] dark:text-white border-r border-[#E5E7EB] dark:border-slate-800 min-w-[270px]">
                    {groupBy === 'building'
                      ? 'Building & SFG20 Regimes'
                      : groupBy === 'asset_group'
                      ? 'Asset Group & Regimes'
                      : 'Contractor & Regimes'}
                  </th>
                  {months.map((m) => {
                    const isCurrent = m.bucket.id === currentMonthId;
                    return (
                      <th
                        key={m.bucket.id}
                        className={`py-2.5 px-2 text-center font-semibold min-w-[78px] border-r last:border-r-0 border-[#F3F4F6] dark:border-slate-800/70 ${
                          isCurrent
                            ? 'bg-[#F8F9FA] dark:bg-slate-800/80 text-[#111827] dark:text-white'
                            : 'text-[#6B7280] dark:text-slate-400'
                        }`}
                      >
                        <div>{m.bucket.shortLabel}</div>
                        {isCurrent && (
                          <div className="text-[9px] font-medium text-[#6B7280] uppercase tracking-wider">
                            Current
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {matrix.rows.map((row, idx) => {
                  const expanded = isRowExpanded(row.key, idx);
                  return (
                    <React.Fragment key={row.key}>
                      {/* Parent Row */}
                      <tr className="hover:bg-[#F8F9FA]/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 py-3 pl-3 pr-3 border-r border-[#E5E7EB] dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => toggleRow(row.key, idx)}
                            className="w-full text-left flex items-center gap-2 cursor-pointer"
                          >
                            {expanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-[#111827] dark:text-white truncate">
                                {row.label}{' '}
                                <span className="font-normal text-[#6B7280]">
                                  ({row.assetCount} asset{row.assetCount === 1 ? '' : 's'})
                                </span>
                              </div>
                            </div>
                          </button>
                        </td>
                        {months.map((m) => {
                          const isCurrent = m.bucket.id === currentMonthId;
                          return (
                            <td
                              key={`${row.key}-${m.bucket.id}`}
                              className={`py-2.5 px-1.5 text-center border-r last:border-r-0 border-[#F3F4F6] dark:border-slate-800/70 ${
                                isCurrent ? 'bg-[#F8F9FA]/70 dark:bg-slate-800/40' : ''
                              }`}
                            >
                              {renderCellPill(row.cellsByMonth.get(m.bucket.id), row.label)}
                            </td>
                          );
                        })}
                      </tr>

                      {/* Expanded SFG20 Regime Sub-Rows */}
                      {expanded &&
                        row.subRows.map((sub) => (
                          <tr
                            key={sub.key}
                            className="bg-[#F8F9FA]/40 dark:bg-slate-950/30 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/40"
                          >
                            <td className="sticky left-0 z-10 bg-[#FCFCFD] dark:bg-slate-900/95 py-2.5 pl-9 pr-3 border-r border-[#E5E7EB] dark:border-slate-800">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[#9CA3AF]">↳</span>
                                <span className="text-xs font-medium text-[#374151] dark:text-slate-200 truncate">
                                  {sub.label}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                    sub.sfg20Tier === 'Statutory'
                                      ? 'bg-red-50 text-red-700 border border-red-200'
                                      : sub.sfg20Tier === 'Mandatory'
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-[#F3F4F6] text-[#6B7280]'
                                  }`}
                                >
                                  {sub.sfg20Tier === 'Statutory' ? 'SFG20 Red' : sub.sfg20Tier}
                                </span>
                              </div>
                            </td>
                            {months.map((m) => {
                              const isCurrent = m.bucket.id === currentMonthId;
                              return (
                                <td
                                  key={`${sub.key}-${m.bucket.id}`}
                                  className={`py-2 px-1.5 text-center border-r last:border-r-0 border-[#F3F4F6] dark:border-slate-800/70 ${
                                    isCurrent ? 'bg-[#F8F9FA]/80 dark:bg-slate-800/50' : ''
                                  }`}
                                >
                                  {renderCellPill(
                                    sub.cellsByMonth.get(m.bucket.id),
                                    row.label,
                                    sub.label
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
