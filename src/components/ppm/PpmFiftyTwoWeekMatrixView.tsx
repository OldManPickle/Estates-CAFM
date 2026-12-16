import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  Download,
  Search,
  X,
} from 'lucide-react';
import { AssetItem, PPMTaskRecord } from '../../types';
import { generateAnnualPpmSchedule, exportPpmScheduleToCsv } from '../../utils/ppmScheduler';
import { getIsoWeekNum } from '../../utils/dateUtils';
import { PpmWeekJobPack } from '../workspace/MasterDetailDrawer';

interface PpmFiftyTwoWeekMatrixViewProps {
  assets: AssetItem[];
  buildings: string[];
  onSelectPpmWeekPack: (pack: PpmWeekJobPack) => void;
  onSelectAsset?: (asset: AssetItem) => void;
  globalSearchQuery?: string;
  onlyStatutoryOverdue?: boolean;
  onClearPulseFilter?: () => void;
}

const WEEKS = Array.from({ length: 52 }, (_, i) => i + 1);

const QUARTERS: { label: string; startWeek: number; span: number }[] = [
  { label: 'Q1 (Jan – Mar)', startWeek: 1, span: 13 },
  { label: 'Q2 (Apr – Jun)', startWeek: 14, span: 13 },
  { label: 'Q3 (Jul – Sep)', startWeek: 27, span: 13 },
  { label: 'Q4 (Oct – Dec)', startWeek: 40, span: 13 },
];

function getFrequencyGlyph(freq: string): string {
  const f = (freq || '').toLowerCase();
  if (f.includes('daily')) return 'D';
  if (f.includes('weekly')) return 'W';
  if (f.includes('bi-monthly')) return '2M';
  if (f.includes('monthly')) return 'M';
  if (f.includes('quarter')) return 'Q';
  if (f.includes('semi')) return '6M';
  if (f.includes('2-year')) return '2Y';
  if (f.includes('3-year')) return '3Y';
  if (f.includes('5-year')) return '5Y';
  if (f.includes('annual')) return 'A';
  return 'P';
}

function isTaskCompletedInLog(asset: AssetItem, task: PPMTaskRecord, year: number): boolean {
  const logs = asset.maintenanceLogs || [];
  const monthKey = `${year}-${String(task.scheduled_month).padStart(2, '0')}`;

  for (const log of logs) {
    if (log.scheduledMonth && log.scheduledMonth === monthKey) {
      return true;
    }
    if (log.completedDate && log.completedDate.startsWith(monthKey)) {
      return true;
    }
    if (log.completedDate) {
      const logYear = parseInt(log.completedDate.slice(0, 4), 10);
      const logWeek = getIsoWeekNum(log.completedDate);
      if (logYear === year && logWeek !== null && Math.abs(logWeek - task.scheduled_week_num) <= 1) {
        return true;
      }
    }
  }

  // Also respect lastCompletedDate if it falls within the same month/year window
  if (asset.lastCompletedDate && asset.lastCompletedDate.startsWith(monthKey)) {
    return true;
  }

  return false;
}

function evaluateTaskStatus(
  asset: AssetItem,
  task: PPMTaskRecord,
  selectedYear: number,
  currentYear: number,
  currentWeek: number
): 'overdue' | 'due_soon' | 'completed' | 'scheduled' {
  if (isTaskCompletedInLog(asset, task, selectedYear)) {
    return 'completed';
  }

  if (selectedYear < currentYear) {
    return 'overdue';
  }

  if (selectedYear === currentYear) {
    if (task.scheduled_week_num < currentWeek) {
      return 'overdue';
    }
    if (task.scheduled_week_num <= currentWeek + 2) {
      return 'due_soon';
    }
  }

  return 'scheduled';
}

interface MatrixAssetRow {
  asset: AssetItem;
  weekCells: Map<
    number,
    {
      task: PPMTaskRecord;
      status: 'overdue' | 'due_soon' | 'completed' | 'scheduled';
    }
  >;
  overdueCount: number;
  dueSoonCount: number;
  completedCount: number;
  totalTasks: number;
  rowAccent: string;
}

export const PpmFiftyTwoWeekMatrixView: React.FC<PpmFiftyTwoWeekMatrixViewProps> = ({
  assets,
  buildings,
  onSelectPpmWeekPack,
  onSelectAsset,
  globalSearchQuery = '',
  onlyStatutoryOverdue = false,
  onClearPulseFilter,
}) => {
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentWeek = useMemo(() => getIsoWeekNum(now.toISOString().split('T')[0]) || 1, [now]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [localSearch, setLocalSearch] = useState<string>('');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('All');
  const [selectedFrequency, setSelectedFrequency] = useState<string>('All');
  const [selectedTier, setSelectedTier] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'overdue' | 'due_soon' | 'completed'>('all');

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const currentWeekColRef = useRef<HTMLTableCellElement | null>(null);

  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  // Generate 52-week schedule tasks via existing CAFM engine
  const allTasks = useMemo(
    () => generateAnnualPpmSchedule(assets, selectedYear),
    [assets, selectedYear]
  );

  // Build asset lookup map
  const assetById = useMemo(() => {
    const map = new Map<string, AssetItem>();
    for (const a of assets) map.set(a.id, a);
    return map;
  }, [assets]);

  // Build rows with week map + weekly totals
  const { rows, weeklyTotals, stats } = useMemo(() => {
    const tasksByAsset = new Map<string, PPMTaskRecord[]>();
    for (const task of allTasks) {
      const list = tasksByAsset.get(task.asset_id) || [];
      list.push(task);
      tasksByAsset.set(task.asset_id, list);
    }

    const builtRows: MatrixAssetRow[] = [];
    const totals = new Array<number>(53).fill(0);
    let totalOverdue = 0;
    let totalDueSoon = 0;
    let totalCompleted = 0;
    let totalScheduled = 0;

    for (const [assetId, assetTasks] of tasksByAsset.entries()) {
      const asset = assetById.get(assetId);
      if (!asset) continue;

      if (selectedBuilding !== 'All' && (asset.building || '') !== selectedBuilding) continue;
      if (selectedFrequency !== 'All' && (asset.ppmFrequency || '') !== selectedFrequency) continue;
      if (selectedTier !== 'All' && (asset.sfg20Tier || '') !== selectedTier) continue;
      if (onlyStatutoryOverdue && asset.sfg20Tier !== 'Statutory') continue;

      if (effectiveSearch) {
        const hay = [
          asset.assetCode,
          asset.assetDescription,
          asset.building,
          asset.location,
          asset.sfg20Code,
          asset.sfg20Tier,
          asset.ppmFrequency,
          asset.assignedTo,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(effectiveSearch)) continue;
      }

      const weekCells = new Map<
        number,
        { task: PPMTaskRecord; status: 'overdue' | 'due_soon' | 'completed' | 'scheduled' }
      >();
      let overdueCount = 0;
      let dueSoonCount = 0;
      let completedCount = 0;

      for (const task of assetTasks) {
        const wk = Math.min(52, Math.max(1, task.scheduled_week_num));
        const status = evaluateTaskStatus(asset, task, selectedYear, currentYear, currentWeek);

        // Keep highest priority if multiple tasks collide in same week
        const existing = weekCells.get(wk);
        const rank = { overdue: 4, due_soon: 3, scheduled: 2, completed: 1 };
        if (!existing || rank[status] > rank[existing.status]) {
          weekCells.set(wk, { task, status });
        }
      }

      for (const [wk, cell] of weekCells.entries()) {
        if (cell.status === 'overdue') overdueCount += 1;
        else if (cell.status === 'due_soon') dueSoonCount += 1;
        else if (cell.status === 'completed') completedCount += 1;
        totals[wk] += 1;
      }

      if (onlyStatutoryOverdue && overdueCount === 0) continue;
      if (statusFilter === 'overdue' && overdueCount === 0) continue;
      if (statusFilter === 'due_soon' && dueSoonCount === 0) continue;
      if (statusFilter === 'completed' && completedCount === 0) continue;

      totalOverdue += overdueCount;
      totalDueSoon += dueSoonCount;
      totalCompleted += completedCount;
      totalScheduled += weekCells.size;

      const rowAccent =
        overdueCount > 0
          ? '#DC2626'
          : dueSoonCount > 0
          ? '#D97706'
          : completedCount > 0 && overdueCount === 0
          ? '#059669'
          : '#64748B';

      builtRows.push({
        asset,
        weekCells,
        overdueCount,
        dueSoonCount,
        completedCount,
        totalTasks: weekCells.size,
        rowAccent,
      });
    }

    // Sort: Overdue statutory first, then overdue, then due soon, then asset code
    builtRows.sort((a, b) => {
      const aStatOver = a.asset.sfg20Tier === 'Statutory' && a.overdueCount > 0 ? 1 : 0;
      const bStatOver = b.asset.sfg20Tier === 'Statutory' && b.overdueCount > 0 ? 1 : 0;
      if (bStatOver !== aStatOver) return bStatOver - aStatOver;
      if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
      if (b.dueSoonCount !== a.dueSoonCount) return b.dueSoonCount - a.dueSoonCount;
      return (a.asset.assetCode || '').localeCompare(b.asset.assetCode || '');
    });

    return {
      rows: builtRows,
      weeklyTotals: totals,
      stats: {
        assetsCount: builtRows.length,
        totalOverdue,
        totalDueSoon,
        totalCompleted,
        totalScheduled,
      },
    };
  }, [
    allTasks,
    assetById,
    selectedBuilding,
    selectedFrequency,
    selectedTier,
    onlyStatutoryOverdue,
    effectiveSearch,
    statusFilter,
    selectedYear,
    currentYear,
    currentWeek,
  ]);

  const scrollToCurrentWeek = () => {
    const container = scrollContainerRef.current;
    const col = currentWeekColRef.current;
    if (!container || !col) return;
    const targetLeft = Math.max(0, col.offsetLeft - 360);
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
  };

  useEffect(() => {
    if (selectedYear === currentYear) {
      const timer = window.setTimeout(scrollToCurrentWeek, 80);
      return () => window.clearTimeout(timer);
    }
  }, [selectedYear, currentYear]);

  const maxWeeklyTotal = useMemo(() => {
    let max = 1;
    for (let w = 1; w <= 52; w++) {
      if (weeklyTotals[w] > max) max = weeklyTotals[w];
    }
    return max;
  }, [weeklyTotals]);

  const frequencyOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (a.ppmFrequency && a.ppmFrequency !== 'None') set.add(a.ppmFrequency);
    }
    return Array.from(set).sort();
  }, [assets]);

  return (
    <div className="space-y-4">
      {/* Pulse Filter Banner if triggered from Pulse Strip */}
      {onlyStatutoryOverdue && (
        <div className="bg-white border border-[#E2E8F0] border-l-4 border-l-[#DC2626] rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              Filtered by Pulse Exception: <strong className="text-slate-900">Statutory Overdue</strong> ({rows.length} assets)
            </span>
          </div>
          {onClearPulseFilter && (
            <button
              type="button"
              onClick={onClearPulseFilter}
              className="text-xs font-medium text-[#0F766E] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filter
            </button>
          )}
        </div>
      )}

      {/* Compact Metrics + Controls Surface */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 tracking-tight">
              52-Week PPM Schedule Matrix — {selectedYear}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any scheduled week block to open its SFG20 compliance job pack in the slide-over drawer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Year Switcher */}
            <div className="inline-flex items-center border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] overflow-hidden">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                className="px-2 py-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
                aria-label="Previous year"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 py-1 text-xs font-mono font-semibold text-slate-900 border-x border-[#E2E8F0] bg-white">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                className="px-2 py-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
                aria-label="Next year"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedYear === currentYear && (
              <button
                type="button"
                onClick={scrollToCurrentWeek}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] hover:bg-[#CCFBF1] rounded-lg transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Jump to W{String(currentWeek).padStart(2, '0')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => exportPpmScheduleToCsv(allTasks, selectedYear)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Inline KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#F8FAFC] border-[#0F766E] ring-1 ring-[#0F766E]/20'
                : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500">Scheduled Visits</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-mono font-semibold text-slate-900">{stats.totalScheduled}</span>
              <span className="text-[11px] text-slate-500">{stats.assetsCount} assets</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((s) => (s === 'overdue' ? 'all' : 'overdue'))}
            className={`text-left px-3 py-2 rounded-lg border border-l-4 border-l-[#DC2626] transition-colors cursor-pointer ${
              statusFilter === 'overdue'
                ? 'bg-red-50/50 border-[#DC2626]'
                : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-[#DC2626]" />
              Overdue Blocks
            </div>
            <div className="mt-0.5 text-lg font-mono font-semibold text-[#DC2626]">{stats.totalOverdue}</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((s) => (s === 'due_soon' ? 'all' : 'due_soon'))}
            className={`text-left px-3 py-2 rounded-lg border border-l-4 border-l-[#D97706] transition-colors cursor-pointer ${
              statusFilter === 'due_soon'
                ? 'bg-amber-50/50 border-[#D97706]'
                : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#D97706]" />
              Due Within 2 Weeks
            </div>
            <div className="mt-0.5 text-lg font-mono font-semibold text-[#D97706]">{stats.totalDueSoon}</div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((s) => (s === 'completed' ? 'all' : 'completed'))}
            className={`text-left px-3 py-2 rounded-lg border border-l-4 border-l-[#059669] transition-colors cursor-pointer ${
              statusFilter === 'completed'
                ? 'bg-emerald-50/50 border-[#059669]'
                : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#059669]" />
              Completed / Verified
            </div>
            <div className="mt-0.5 text-lg font-mono font-semibold text-[#059669]">{stats.totalCompleted}</div>
          </button>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E2E8F0]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter assets by tag, SFG20 code, description, location..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0F766E]"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedBuilding}
            onChange={(e) => setSelectedBuilding(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg text-slate-700 focus:outline-none focus:border-[#0F766E]"
          >
            <option value="All">All Buildings</option>
            {buildings.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={selectedFrequency}
            onChange={(e) => setSelectedFrequency(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg text-slate-700 focus:outline-none focus:border-[#0F766E]"
          >
            <option value="All">All Frequencies</option>
            {frequencyOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg text-slate-700 focus:outline-none focus:border-[#0F766E]"
          >
            <option value="All">All SFG20 Tiers</option>
            <option value="Statutory">Statutory</option>
            <option value="Mandatory">Mandatory</option>
            <option value="Discretionary">Discretionary</option>
          </select>

          {/* Compact Legend */}
          <div className="ml-auto flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#DC2626]" />
              Overdue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#D97706]" />
              Due Soon
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#059669]" />
              Verified
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#0F766E]" />
              Major Annual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#64748B]" />
              Routine
            </span>
          </div>
        </div>
      </div>

      {/* 52-Week Interactive Heatmap Matrix */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        {rows.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-800">No PPM assets match the current filters</p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your search or status filter to view the full 52-week maintenance plan.
            </p>
          </div>
        ) : (
          <div ref={scrollContainerRef} className="overflow-x-auto max-h-[68vh] overflow-y-auto relative">
            <table className="border-collapse w-max min-w-full text-left">
              <thead className="sticky top-0 z-20 bg-white">
                {/* Quarter Header Row */}
                <tr className="border-b border-[#E2E8F0]">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-30 bg-[#F8FAFC] border-r border-[#E2E8F0] px-3 py-2 min-w-[248px] max-w-[280px] align-bottom"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Asset / SFG20 Plan
                    </div>
                    <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                      {rows.length} active plant items
                    </div>
                  </th>
                  {QUARTERS.map((q) => (
                    <th
                      key={q.label}
                      colSpan={q.span}
                      className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 bg-[#F8FAFC] border-r border-[#E2E8F0] text-center"
                    >
                      {q.label}
                    </th>
                  ))}
                </tr>

                {/* Week W01 - W52 Header Row */}
                <tr className="border-b border-[#E2E8F0]">
                  {WEEKS.map((wk) => {
                    const isCurr = selectedYear === currentYear && wk === currentWeek;
                    const isQuarterEnd = wk % 13 === 0;
                    return (
                      <th
                        key={wk}
                        ref={isCurr ? currentWeekColRef : undefined}
                        className={`px-0.5 py-1.5 text-center font-mono text-[10px] w-[30px] min-w-[30px] select-none ${
                          isCurr
                            ? 'bg-[#CCFBF1] text-[#0F766E] font-bold'
                            : 'bg-white text-slate-500 font-medium'
                        } ${isQuarterEnd ? 'border-r border-[#CBD5E1]' : 'border-r border-[#F1F5F9]'}`}
                        title={isCurr ? `Current Week (W${String(wk).padStart(2, '0')})` : `Week ${wk}`}
                      >
                        W{String(wk).padStart(2, '0')}
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0]">
                {rows.map((row) => {
                  const freqGlyph = getFrequencyGlyph(row.asset.ppmFrequency || 'Annual');
                  return (
                    <tr key={row.asset.id} className="group hover:bg-[#F8FAFC]/80 transition-colors">
                      {/* Sticky Left Asset Column with 4px left-edge status bar */}
                      <td
                        className="sticky left-0 z-10 bg-white group-hover:bg-[#F8FAFC] border-r border-[#E2E8F0] p-0 min-w-[248px] max-w-[280px]"
                      >
                        <div
                          className="flex items-center gap-2 px-3 py-2 border-l-4"
                          style={{ borderLeftColor: row.rowAccent }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectAsset?.(row.asset)}
                                className="font-mono text-[11px] font-semibold text-slate-900 hover:text-[#0F766E] truncate cursor-pointer text-left"
                                title={`Open ${row.asset.assetCode} details`}
                              >
                                {row.asset.assetCode}
                              </button>
                              {row.asset.sfg20Code && (
                                <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                  · {row.asset.sfg20Code}
                                </span>
                              )}
                              {row.asset.sfg20Tier === 'Statutory' && (
                                <span className="text-[9px] font-semibold uppercase tracking-wide text-[#DC2626] shrink-0">
                                  STAT
                                </span>
                              )}
                            </div>
                            <div
                              className="text-xs text-slate-700 truncate"
                              title={row.asset.assetDescription}
                            >
                              {row.asset.assetDescription}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                              <span>{row.asset.building || 'Estate'}</span>
                              <span>·</span>
                              <span>{row.asset.ppmFrequency || 'Annual'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* W01..W52 Cells */}
                      {WEEKS.map((wk) => {
                        const cell = row.weekCells.get(wk);
                        const isCurr = selectedYear === currentYear && wk === currentWeek;
                        const isQuarterEnd = wk % 13 === 0;

                        let blockStyle = '';
                        if (cell) {
                          if (cell.status === 'overdue') {
                            blockStyle = 'bg-[#DC2626] text-white hover:bg-[#B91C1C]';
                          } else if (cell.status === 'due_soon') {
                            blockStyle = 'bg-[#D97706] text-white hover:bg-[#B45309]';
                          } else if (cell.status === 'completed') {
                            blockStyle = 'bg-[#059669] text-white hover:bg-[#047857]';
                          } else if (cell.task.is_major_annual) {
                            blockStyle = 'bg-[#0F766E] text-white hover:bg-[#115E59]';
                          } else {
                            blockStyle = 'bg-[#64748B]/15 text-[#334155] hover:bg-[#64748B] hover:text-white border border-[#CBD5E1]';
                          }
                        }

                        return (
                          <td
                            key={wk}
                            className={`p-0.5 text-center align-middle w-[30px] min-w-[30px] ${
                              isCurr ? 'bg-[#F0FDFA]' : ''
                            } ${isQuarterEnd ? 'border-r border-[#CBD5E1]' : 'border-r border-[#F1F5F9]'}`}
                          >
                            {cell ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectPpmWeekPack({
                                    asset: row.asset,
                                    task: cell.task,
                                    weekNumber: wk,
                                    year: selectedYear,
                                    status: cell.status,
                                  })
                                }
                                title={`${row.asset.assetCode} — W${String(wk).padStart(2, '0')} (${cell.task.task_frequency}, ${cell.status.replace('_', ' ')}) — Click to open job pack`}
                                className={`w-[24px] h-[22px] rounded-[4px] font-mono text-[10px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer ${blockStyle}`}
                              >
                                {freqGlyph}
                              </button>
                            ) : (
                              <span className="inline-block w-[24px] h-[22px]" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>

              {/* Weekly Workload Heatmap Footer */}
              <tfoot className="sticky bottom-0 z-20 bg-[#F8FAFC] border-t-2 border-[#E2E8F0]">
                <tr>
                  <td className="sticky left-0 z-30 bg-[#F8FAFC] border-r border-[#E2E8F0] px-3 py-2 text-[11px] font-semibold text-slate-600">
                    Weekly Visit Density
                  </td>
                  {WEEKS.map((wk) => {
                    const count = weeklyTotals[wk] || 0;
                    const ratio = count / maxWeeklyTotal;
                    const heatBg =
                      count === 0
                        ? 'bg-transparent text-slate-300'
                        : ratio > 0.75
                        ? 'bg-[#0F766E]/25 text-[#0F766E] font-bold'
                        : ratio > 0.4
                        ? 'bg-[#0F766E]/12 text-[#0F766E] font-semibold'
                        : 'bg-slate-200/60 text-slate-600';
                    const isQuarterEnd = wk % 13 === 0;
                    return (
                      <td
                        key={wk}
                        className={`p-0.5 text-center font-mono text-[10px] ${
                          isQuarterEnd ? 'border-r border-[#CBD5E1]' : 'border-r border-[#F1F5F9]'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center justify-center w-[24px] h-[20px] rounded-[3px] ${heatBg}`}
                        >
                          {count > 0 ? count : '·'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
