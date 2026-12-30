import React, { useMemo } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import type { AssetItem } from '../../types';
import type { MonthlyContractorGroup, ScheduledAssetEntry } from '../../utils/monthlyPpmSchedule';
import { evaluateScheduledEntrySla } from '../../utils/ppmSlaUtils';
import { getSystemVisualMeta } from '../../utils/visualSystemIcons';
import { FilteredMonthProjection, formatDateUk } from './ppmScheduleTypes';
import { EntityChip } from '../shared/EntityChip';
import { EntityCompletenessBadges } from '../shared/PaperworkCompletenessBadges';

export interface PpmActionBoardViewProps {
  projection: FilteredMonthProjection;
  todayIso: string;
  onOpenAssetPassport: (asset: AssetItem) => void;
  onCompletePpmAsset?: (
    asset: AssetItem,
    defaultPerformedBy?: string,
    scheduledMonth?: string,
    groupLabel?: string,
    regimeId?: string
  ) => void;
}

interface ActionBoardCard {
  id: string;
  entry: ScheduledAssetEntry;
  group: MonthlyContractorGroup;
  dueDate: string;
  isCompleted: boolean;
}

function getInitials(label: string): string {
  const clean = (label || 'ET').trim();
  const words = clean.split(/[\s/&_-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'ET';
}

function getFrequencyBadgeClass(freq: string): string {
  const lower = (freq || '').toLowerCase();
  if (lower.includes('week') || lower.includes('day')) {
    return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60';
  }
  if (lower.includes('month') && !lower.includes('6') && !lower.includes('bi')) {
    return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60';
  }
  if (lower.includes('quarter') || lower.includes('6')) {
    return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60';
  }
  return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60';
}

export const PpmActionBoardView: React.FC<PpmActionBoardViewProps> = ({
  projection,
  todayIso,
  onOpenAssetPassport,
  onCompletePpmAsset,
}) => {
  const { overdueCards, dueThisWeekCards, upcomingCards, completedCount, totalCount } = useMemo(() => {
    const overdue: ActionBoardCard[] = [];
    const dueWeek: ActionBoardCard[] = [];
    const upcoming: ActionBoardCard[] = [];

    const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
    const weekAheadMs = Number.isNaN(todayMs) ? 0 : todayMs + 7 * 24 * 60 * 60 * 1000;
    const seen = new Set<string>();
    let completed = 0;
    let total = 0;

    for (const group of projection.groups) {
      for (const entry of group.entries) {
        const key = `${entry.asset.id}::${entry.task.regime_id || entry.task.task_frequency || 'default'}`;
        if (seen.has(key)) continue;
        seen.add(key);
        total += 1;

        const isCompleted = Boolean(entry.isCompletedForMonth);
        if (isCompleted) {
          completed += 1;
        }

        const dueDate =
          entry.task.target_date || entry.asset.nextDueDate || projection.bucket.id + '-01';
        const sla = evaluateScheduledEntrySla(entry, todayIso);

        const card: ActionBoardCard = {
          id: key,
          entry,
          group,
          dueDate,
          isCompleted,
        };

        if (!isCompleted && (entry.isOverdue || sla.isBreached)) {
          overdue.push(card);
        } else {
          const dueMs = Date.parse(`${dueDate}T00:00:00Z`);
          if (!isCompleted && !Number.isNaN(dueMs) && weekAheadMs > 0 && dueMs <= weekAheadMs) {
            dueWeek.push(card);
          } else {
            upcoming.push(card);
          }
        }
      }
    }

    const byDate = (a: ActionBoardCard, b: ActionBoardCard) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      return a.dueDate.localeCompare(b.dueDate);
    };

    overdue.sort(byDate);
    dueWeek.sort(byDate);
    upcoming.sort(byDate);

    return {
      overdueCards: overdue,
      dueThisWeekCards: dueWeek,
      upcomingCards: upcoming,
      completedCount: completed,
      totalCount: total,
    };
  }, [projection, todayIso]);

  const completionPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  const renderTaskCard = (card: ActionBoardCard) => {
    const { entry, group, dueDate, isCompleted } = card;
    const asset = entry.asset;
    const sysMeta = getSystemVisualMeta(asset.assetSystem, asset.assetDescription);
    const SysIcon = sysMeta.icon;
    const freqLabel = entry.task.task_frequency || asset.ppmFrequency || 'Scheduled';
    const assigneeLabel =
      group.kind === 'unassigned'
        ? asset.assignedTo || 'In-House'
        : group.displayName;
    const initials = getInitials(assigneeLabel);

    return (
      <div
        key={card.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenAssetPassport(asset)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenAssetPassport(asset);
          }
        }}
        className={`group rounded-2xl bg-white dark:bg-slate-900 border p-4 transition-all cursor-pointer space-y-3.5 ${
          isCompleted
            ? 'border-emerald-200/80 dark:border-emerald-900/60 opacity-85 hover:opacity-100'
            : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${sysMeta.badgeBgClass} ${sysMeta.iconColorClass}`}
            >
              <SysIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                {entry.task.regime_name || asset.assetDescription || asset.assetCode}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {asset.building || 'General Campus'}
                {asset.location ? ` · ${asset.location}` : ''}
              </div>
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <EntityChip
                  type="asset"
                  id={asset.id}
                  label={asset.assetCode}
                  size="xs"
                  statusDot={asset.sfg20Tier === 'Statutory' ? 'sfg20_red' : undefined}
                  onClick={() => onOpenAssetPassport(asset)}
                />
                {entry.task.regime_id && (
                  <EntityCompletenessBadges
                    entityType="ppm"
                    entityId={entry.task.regime_id}
                    compact
                  />
                )}
              </div>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap shrink-0 ${getFrequencyBadgeClass(
              freqLabel
            )}`}
          >
            {freqLabel}
          </span>
        </div>

        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              title={assigneeLabel}
              className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center shrink-0"
            >
              {initials}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{formatDateUk(dueDate)}</span>
            </span>
          </div>

          {isCompleted ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              <span>Signed Off</span>
            </span>
          ) : (
            onCompletePpmAsset && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompletePpmAsset(
                    asset,
                    assigneeLabel,
                    projection.bucket.id,
                    group.displayName,
                    entry.task.regime_id
                  );
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-900 hover:text-white dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
              >
                Sign Off
              </button>
            )
          )}
        </div>
      </div>
    );
  };

  return (
    <div id="ppm-visual-action-board" className="space-y-5">
      {/* Sleek Monthly Compliance Progress Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-5 py-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            {projection.bucket.fullLabel} Compliance Progress
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {completedCount} of {totalCount} completed this month · {completionPct}%
          </div>
        </div>

        <div className="flex items-center gap-3 flex-1 sm:max-w-md">
          <div className="h-2.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                completionPct >= 90
                  ? 'bg-emerald-500'
                  : completionPct >= 70
                  ? 'bg-amber-500'
                  : 'bg-blue-600'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, completionPct))}%` }}
            />
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold font-mono tabular-nums bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
            {completionPct}%
          </span>
        </div>
      </div>

      {/* 3-Column Visual Action Board: Overdue | Due This Week | Upcoming This Month */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Column 1: Overdue */}
        <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/50 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Overdue
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-rose-100/90 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300">
                {overdueCards.length}
              </span>
            </div>
          </div>

          {overdueCards.length === 0 ? (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 py-10 px-4 text-center space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Zero overdue PPMs
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Every statutory task in this scope is on track.
              </p>
            </div>
          ) : (
            <div className="space-y-3">{overdueCards.map(renderTaskCard)}</div>
          )}
        </section>

        {/* Column 2: Due This Week */}
        <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/50 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Due This Week
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-amber-100/90 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                {dueThisWeekCards.length}
              </span>
            </div>
          </div>

          {dueThisWeekCards.length === 0 ? (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 py-10 px-4 text-center space-y-1.5">
              <Clock className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Nothing due in the next 7 days
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Upcoming tasks for {projection.bucket.shortLabel} appear on the right.
              </p>
            </div>
          ) : (
            <div className="space-y-3">{dueThisWeekCards.map(renderTaskCard)}</div>
          )}
        </section>

        {/* Column 3: Upcoming This Month */}
        <section className="rounded-2xl bg-slate-50/90 dark:bg-slate-950/50 border border-slate-200/90 dark:border-slate-800 p-4 space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Upcoming This Month
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-blue-100/80 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                {upcomingCards.length}
              </span>
            </div>
          </div>

          {upcomingCards.length === 0 ? (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-dashed border-slate-200 dark:border-slate-800 py-10 px-4 text-center space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                No further tasks scheduled
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Select another month above to preview future PPM workloads.
              </p>
            </div>
          ) : (
            <div className="space-y-3">{upcomingCards.map(renderTaskCard)}</div>
          )}
        </section>
      </div>
    </div>
  );
};
