import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  PhoneCall,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import { AssetItem, CalloutAssignmentType, CalloutPriority } from '../../types';
import { ScheduledAssetEntry } from '../../utils/monthlyPpmSchedule';
import {
  buildPpmEscalationDescription,
  evaluateScheduledEntrySla,
} from '../../utils/ppmSlaUtils';
import {
  FilteredMonthProjection,
  formatDateUk,
  formatFullDateUk,
  getTodayLocalIso,
} from './ppmScheduleTypes';
import { AssignedTeamBadge } from './AssignedTeamBadge';
import { PpmSlaIndicator } from './PpmSlaIndicator';
import { JobStatusStepper } from '../shared/JobStatusStepper';

interface PpmCalendarGridViewProps {
  projection: FilteredMonthProjection;
  months: FilteredMonthProjection[];
  onSelectMonth: (monthId: string) => void;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onCompletePpmAsset?: (
    asset: AssetItem,
    defaultPerformedBy?: string,
    scheduledMonth?: string,
    groupLabel?: string,
    regimeId?: string
  ) => void;
  onCompletePpmDayBatch?: (assets: AssetItem[], label: string, monthId?: string) => void;
  onEscalatePpmAsset?: (request: {
    asset: AssetItem;
    defaultAssignmentType?: CalloutAssignmentType;
    priority: CalloutPriority;
    description: string;
  }) => void;
}

interface CalendarTaskItem {
  entry: ScheduledAssetEntry;
  groupDisplayName: string;
  groupKind: string;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const PpmCalendarGridView: React.FC<PpmCalendarGridViewProps> = React.memo(({
  projection,
  months,
  onSelectMonth,
  onOpenAssetPassport,
  onCompletePpmAsset,
  onCompletePpmDayBatch,
  onEscalatePpmAsset,
}) => {
  const { bucket, groups } = projection;
  const todayIso = useMemo(() => getTodayLocalIso(), []);

  // Build calendar cells for the active month (Mon–Sun alignment)
  const { calendarCells, tasksByDate, unanchoredTasks } = useMemo(() => {
    const year = bucket.year;
    const monthIndex = bucket.month - 1; // 0-11
    const firstDay = new Date(year, monthIndex, 1);
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    // Convert JS getDay() (Sun=0..Sat=6) to Monday-first offset (Mon=0..Sun=6)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const map = new Map<string, CalendarTaskItem[]>();
    const outside: CalendarTaskItem[] = [];
    const monthPrefix = `${year}-${String(bucket.month).padStart(2, '0')}-`;

    for (const group of groups) {
      for (const entry of group.entries) {
        const targetDate = (entry.task.target_date || '').trim();
        const item: CalendarTaskItem = {
          entry,
          groupDisplayName: group.displayName,
          groupKind: group.kind,
        };

        if (targetDate.startsWith(monthPrefix) && targetDate.length === 10) {
          const list = map.get(targetDate) || [];
          list.push(item);
          map.set(targetDate, list);
        } else {
          outside.push(item);
        }
      }
    }

    // Sort items within each day: Overdue -> Statutory -> Mandatory -> AssetCode
    const sortItems = (items: CalendarTaskItem[]) =>
      items.sort((a, b) => {
        if (a.entry.isOverdue !== b.entry.isOverdue) return a.entry.isOverdue ? -1 : 1;
        const tierRank = (t: string) => (t === 'Statutory' ? 0 : t === 'Mandatory' ? 1 : 2);
        const tDiff = tierRank(a.entry.asset.sfg20Tier) - tierRank(b.entry.asset.sfg20Tier);
        if (tDiff !== 0) return tDiff;
        return a.entry.asset.assetCode.localeCompare(b.entry.asset.assetCode);
      });

    for (const [k, list] of map.entries()) {
      map.set(k, sortItems(list));
    }
    sortItems(outside);

    const cells: Array<{ iso: string | null; dayNumber: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ iso: null, dayNumber: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${monthPrefix}${String(day).padStart(2, '0')}`;
      cells.push({ iso, dayNumber: day });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, dayNumber: null });
    }

    return {
      calendarCells: cells,
      tasksByDate: map,
      unanchoredTasks: outside,
    };
  }, [bucket.year, bucket.month, groups]);

  // Default selected day: today if populated in this month, otherwise first populated day in this month
  const defaultDayKey = useMemo(() => {
    if (tasksByDate.has(todayIso)) return todayIso;
    const sortedDates = Array.from(tasksByDate.keys()).sort();
    if (sortedDates.length > 0) return sortedDates[0];
    if (unanchoredTasks.length > 0) return '__unanchored__';
    return null;
  }, [tasksByDate, todayIso, unanchoredTasks.length]);

  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(defaultDayKey);

  // Sync selected day whenever month or filter changes if previous selection is no longer in this month
  useEffect(() => {
    if (selectedDayKey === '__unanchored__' && unanchoredTasks.length > 0) return;
    if (selectedDayKey && tasksByDate.has(selectedDayKey)) return;
    setSelectedDayKey(defaultDayKey);
  }, [bucket.id, defaultDayKey, selectedDayKey, tasksByDate, unanchoredTasks.length]);

  const activeDayItems = useMemo<CalendarTaskItem[]>(() => {
    if (!selectedDayKey) return [];
    if (selectedDayKey === '__unanchored__') return unanchoredTasks;
    return tasksByDate.get(selectedDayKey) || [];
  }, [selectedDayKey, tasksByDate, unanchoredTasks]);

  const activeDayStats = useMemo(() => {
    const uniqueAssets = new Map<string, AssetItem>();
    const completedAssetIds = new Set<string>();
    const companies = new Set<string>();
    let estHours = 0;
    let statutory = 0;
    let overdue = 0;

    for (const item of activeDayItems) {
      uniqueAssets.set(item.entry.asset.id, item.entry.asset);
      if (item.entry.isCompletedForMonth) {
        completedAssetIds.add(item.entry.asset.id);
      }
      companies.add(item.groupDisplayName);
      estHours += Number(item.entry.task.estimated_hours ?? item.entry.asset.estimatedHours ?? 0) || 0;
      if (item.entry.asset.sfg20Tier === 'Statutory') statutory += 1;
      if (item.entry.isOverdue) overdue += 1;
    }

    const uniqueAssetsList = Array.from(uniqueAssets.values());
    const completedCount = completedAssetIds.size;
    const remainingCount = Math.max(0, uniqueAssetsList.length - completedCount);

    return {
      uniqueAssetsList,
      completedCount,
      remainingCount,
      isDayComplete: uniqueAssetsList.length > 0 && remainingCount === 0,
      companyCount: companies.size,
      estHours: Math.round(estHours * 10) / 10,
      statutory,
      overdue,
    };
  }, [activeDayItems]);

  const currentMonthIdx = months.findIndex((m) => m.bucket.id === bucket.id);
  const prevMonth = currentMonthIdx > 0 ? months[currentMonthIdx - 1] : null;
  const nextMonth =
    currentMonthIdx >= 0 && currentMonthIdx < months.length - 1
      ? months[currentMonthIdx + 1]
      : null;

  return (
    <div id="ppm-calendar-grid-view" className="space-y-4">
      {/* Unanchored / Carry-Over Overdue Strip (only if tasks fall outside the calendar dates of this month) */}
      {unanchoredTasks.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 dark:text-slate-200">
              <span className="font-semibold text-slate-900 dark:text-white">
                {unanchoredTasks.length} {unanchoredTasks.length === 1 ? 'task carries' : 'tasks carry'} an earlier or unanchored due date
              </span>{' '}
              in this {bucket.fullLabel} schedule.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDayKey('__unanchored__')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedDayKey === '__unanchored__'
                ? 'bg-amber-700 border-amber-700 text-white'
                : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-900/40'
            }`}
          >
            Inspect Carry-Over ({unanchoredTasks.length})
          </button>
        </div>
      )}

      {/* Main Split: Calendar Grid + Selected Day Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* 7-Column Month Calendar */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Calendar Toolbar */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950/40">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {bucket.fullLabel}
              </h4>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                · {tasksByDate.size} {tasksByDate.size === 1 ? 'active day' : 'active days'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!prevMonth}
                onClick={() => prevMonth && onSelectMonth(prevMonth.bucket.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={prevMonth ? `Previous: ${prevMonth.bucket.fullLabel}` : 'Start of rolling window'}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{prevMonth?.bucket.shortLabel || 'Prev'}</span>
              </button>
              <button
                type="button"
                disabled={!nextMonth}
                onClick={() => nextMonth && onSelectMonth(nextMonth.bucket.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={nextMonth ? `Next: ${nextMonth.bucket.fullLabel}` : 'End of rolling window'}
              >
                <span className="hidden sm:inline">{nextMonth?.bucket.shortLabel || 'Next'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="py-2 px-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-r last:border-r-0 border-slate-100 dark:border-slate-800/80"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso || cell.dayNumber === null) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[92px] sm:min-h-[112px] bg-slate-50/40 dark:bg-slate-950/30"
                  />
                );
              }

              const dayItems = tasksByDate.get(cell.iso) || [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDayKey;
              const statCount = dayItems.filter((i) => i.entry.asset.sfg20Tier === 'Statutory').length;
              const mandCount = dayItems.filter((i) => i.entry.asset.sfg20Tier === 'Mandatory').length;
              const discCount = Math.max(0, dayItems.length - statCount - mandCount);
              const overdueCount = dayItems.filter((i) => i.entry.isOverdue).length;
              const visiblePreview = dayItems.slice(0, 2);
              const overflowCount = dayItems.length - visiblePreview.length;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDayKey(cell.iso)}
                  aria-pressed={isSelected}
                  className={`min-h-[92px] sm:min-h-[112px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'bg-blue-50/90 dark:bg-blue-950/50 ring-1 ring-inset ring-blue-600/70 dark:ring-blue-500/70'
                      : dayItems.length > 0
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      : 'bg-white dark:bg-slate-900/70 hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div>
                    {/* Day Number + Count */}
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-mono font-semibold tabular-nums ${
                          isToday
                            ? 'bg-blue-700 text-white'
                            : isSelected
                            ? 'text-blue-800 dark:text-blue-200 font-bold'
                            : dayItems.length > 0
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>

                      {dayItems.length > 0 && (
                        <span
                          className={`text-[10px] font-mono font-bold tabular-nums ${
                            overdueCount > 0
                              ? 'text-red-700 dark:text-red-400'
                              : statCount > 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {dayItems.length}
                        </span>
                      )}
                    </div>

                    {/* Preview Task Lines */}
                    {visiblePreview.length > 0 && (
                      <div className="space-y-1">
                        {visiblePreview.map((item) => {
                          const tier = item.entry.asset.sfg20Tier;
                          const toneClass = item.entry.isOverdue
                            ? 'bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200 border-red-200 dark:border-red-900/80'
                            : tier === 'Statutory'
                            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 border-rose-200/90 dark:border-rose-900/70'
                            : tier === 'Mandatory'
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-amber-200/80 dark:border-amber-900/60'
                            : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700';

                          return (
                            <div
                              key={item.entry.task.id}
                              className={`px-1.5 py-0.5 rounded border text-[10px] leading-tight truncate ${toneClass}`}
                              title={`${item.entry.asset.assetCode} — ${item.entry.asset.assetDescription} (${item.entry.asset.assignedTo || item.groupDisplayName})`}
                            >
                              <span className="font-mono font-semibold">
                                {item.entry.asset.assetCode}
                              </span>
                              <span className="hidden sm:inline opacity-80">
                                {' '}{item.entry.asset.assetDescription}
                              </span>
                            </div>
                          );
                        })}
                        {overflowCount > 0 && (
                          <div className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 px-1 font-mono tabular-nums">
                            +{overflowCount} more
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subtle Bottom Compliance Proportion Bar */}
                  {dayItems.length > 0 && (
                    <div className="mt-1.5 h-1 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                      {statCount > 0 && (
                        <div
                          className="h-full bg-rose-500"
                          style={{ width: `${(statCount / dayItems.length) * 100}%` }}
                        />
                      )}
                      {mandCount > 0 && (
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${(mandCount / dayItems.length) * 100}%` }}
                        />
                      )}
                      {discCount > 0 && (
                        <div
                          className="h-full bg-slate-400 dark:bg-slate-500"
                          style={{ width: `${(discCount / dayItems.length) * 100}%` }}
                        />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Detail Panel */}
        <aside
          id="ppm-calendar-day-drawer"
          className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                  {selectedDayKey === '__unanchored__'
                    ? 'Carry-Over & Earlier Due Dates'
                    : 'Scheduled Day Brief'}
                </div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                  {selectedDayKey === '__unanchored__'
                    ? `${bucket.fullLabel} Carry-Over`
                    : selectedDayKey
                    ? formatFullDateUk(selectedDayKey)
                    : bucket.fullLabel}
                </h4>
              </div>

              {onCompletePpmDayBatch && activeDayStats.uniqueAssetsList.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onCompletePpmDayBatch(
                      activeDayStats.uniqueAssetsList,
                      selectedDayKey === '__unanchored__'
                        ? `${bucket.fullLabel} Carry-Over`
                        : selectedDayKey
                        ? formatDateUk(selectedDayKey)
                        : bucket.fullLabel,
                      bucket.id
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeDayStats.isDayComplete
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {activeDayStats.isDayComplete ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Day Complete</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Complete Day ({activeDayStats.remainingCount})</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Clean Unboxed Day Summary Line */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeDayItems.length} {activeDayItems.length === 1 ? 'task' : 'tasks'}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span>
                {activeDayStats.companyCount}{' '}
                {activeDayStats.companyCount === 1 ? 'company' : 'companies'}
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span>{activeDayStats.estHours.toFixed(1)}h est.</span>
              {activeDayStats.statutory > 0 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                  <span className="text-rose-700 dark:text-rose-400 font-semibold">
                    {activeDayStats.statutory} Statutory
                  </span>
                </>
              )}
            </div>
          </div>

          {activeDayItems.length === 0 ? (
            <div className="p-8 text-center">
              <CalendarDays className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                No PPM tasks scheduled on this date
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Select any highlighted day on the calendar to review contractor visits and sign off work.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[580px] overflow-y-auto">
              {activeDayItems.map((item) => {
                const { asset, task, isOverdue } = item.entry;
                const estHours = Number(task.estimated_hours ?? asset.estimatedHours ?? 0) || 0;
                const permit = (asset.permitRequired || task.permit_required || '').trim();
                const hasPermit = Boolean(permit && permit.toLowerCase() !== 'none');

                return (
                  <div
                    key={task.id}
                    className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => onOpenAssetPassport(asset)}
                            className="font-mono font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            {asset.assetCode}
                          </button>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              asset.sfg20Tier === 'Statutory'
                                ? 'text-rose-700 dark:text-rose-400'
                                : asset.sfg20Tier === 'Mandatory'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {asset.sfg20Tier === 'Statutory' && (
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                            )}
                            <span>{asset.sfg20Tier}</span>
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 leading-snug">
                          {asset.assetDescription}
                        </div>
                        {task.regime_name && (
                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70">
                              {task.checklist_template_id && (
                                <ClipboardCheck className="w-3 h-3 shrink-0" />
                              )}
                              <span>{task.regime_name}</span>
                            </span>
                          </div>
                        )}

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <AssignedTeamBadge
                            assignedTo={asset.assignedTo}
                            fallbackName={
                              item.groupKind === 'unassigned' ? undefined : item.groupDisplayName
                            }
                            isInHouseGroup={item.groupKind === 'in_house'}
                            compact
                          />
                          <span>
                            {[asset.building, asset.location].filter(Boolean).join(' / ') || 'Site-wide'}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          <span>{task.task_frequency}</span>
                          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{estHours.toFixed(1)}h</span>
                          </span>
                          {hasPermit && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                              <span className="font-sans font-medium text-amber-700 dark:text-amber-400">
                                Permit: {permit}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
                          <JobStatusStepper
                            status={
                              item.entry.isCompletedForMonth
                                ? 'completed'
                                : bucket.isCurrentMonth || asset.assetStatus === 'Under Repair'
                                ? 'in_progress'
                                : 'scheduled'
                            }
                            jobType="ppm"
                            isOverdue={!item.entry.isCompletedForMonth && isOverdue}
                            compact
                          />
                          <PpmSlaIndicator sla={evaluateScheduledEntrySla(item.entry, todayIso)} />
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-end flex-wrap gap-1.5">
                      {onCompletePpmAsset && (
                        <button
                          type="button"
                          onClick={() =>
                            onCompletePpmAsset(
                              asset,
                              item.groupKind === 'unassigned' ? undefined : item.groupDisplayName,
                              bucket.id,
                              `${item.groupDisplayName} · ${bucket.fullLabel}`,
                              task.regime_id
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                            item.entry.isCompletedForMonth
                              ? 'text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600 dark:border-emerald-500'
                              : 'text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border-amber-300 dark:border-amber-800'
                          }`}
                          title={
                            item.entry.isCompletedForMonth
                              ? `PPM completed${item.entry.completedDateForMonth ? ` on ${formatDateUk(item.entry.completedDateForMonth)}` : ''} — click to log another completion`
                              : `Not yet done — click to mark PPM done for ${asset.assetCode}`
                          }
                        >
                          {item.entry.isCompletedForMonth ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                              <span>Done</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                              <span>Not Yet Done</span>
                            </>
                          )}
                        </button>
                      )}
                      {(() => {
                        const sla = evaluateScheduledEntrySla(item.entry, todayIso);
                        if (!onEscalatePpmAsset || item.entry.isCompletedForMonth || !sla.isEscalationCandidate) {
                          return null;
                        }
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              onEscalatePpmAsset({
                                asset,
                                defaultAssignmentType:
                                  item.groupKind === 'in_house' ? 'in_house' : 'contractor',
                                priority: sla.recommendedPriority,
                                description: buildPpmEscalationDescription({
                                  asset,
                                  frequency: task.task_frequency,
                                  targetDate: task.target_date,
                                  sla,
                                  monthLabel: bucket.fullLabel,
                                }),
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            title={`Escalate ${asset.assetCode} (${sla.shortLabel}) to a reactive or contractor job`}
                          >
                            <PhoneCall className="w-3 h-3" />
                            <span>Escalate</span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => onOpenAssetPassport(asset)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Passport</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
});

PpmCalendarGridView.displayName = 'PpmCalendarGridView';
