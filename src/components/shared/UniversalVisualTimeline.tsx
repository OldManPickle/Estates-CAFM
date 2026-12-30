import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Repeat,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AssetGroupKind,
  AssetNameAliasRule,
  ExplicitAssetGroup,
  ManagedTeamMember,
  SessionChangeLogEntry,
} from '../../types';
import type { RelationalDataset, RelationalEntityType } from '../../utils/relationalGraph';
import type { AssetGroupSummary } from '../../utils/asset360';
import {
  buildUniversalTimeline,
  type GlobalTimelineMode,
  type TimelineScopeType,
  type TimelineZoomRange,
  type UniversalTimelineItem,
} from '../../utils/universalTimeline';
import { formatGbp } from '../../services/jobCostingService';
import { EntityChip } from './EntityChip';
import { ExceptionDot } from './StatusHairline';

export interface UniversalVisualTimelineProps {
  scopeType: TimelineScopeType;
  scopeId?: string;
  dataset: RelationalDataset;
  tenantId?: string;
  teamMembers?: ManagedTeamMember[];
  changeLogs?: SessionChangeLogEntry[];
  explicitGroups?: ExplicitAssetGroup[];
  aliasRules?: AssetNameAliasRule[];
  defaultAssetGroupKind?: AssetGroupKind;
  activeGroupOverride?: AssetGroupSummary | null;
  defaultZoom?: TimelineZoomRange;
  defaultGlobalMode?: GlobalTimelineMode;
  heading?: string;
  subtitle?: string;
  isLoading?: boolean;
  errorMessage?: string | null;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  className?: string;
}

const ZOOM_OPTIONS: { id: TimelineZoomRange; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function shiftAnchorDate(base: Date, zoom: TimelineZoomRange, dir: -1 | 1): Date {
  const days =
    zoom === 'day'
      ? 1
      : zoom === 'week'
      ? 7
      : zoom === 'month'
      ? 30
      : zoom === 'quarter'
      ? 90
      : 365;
  return new Date(base.getTime() + dir * days * DAY_MS);
}

function getEventBarClasses(item: UniversalTimelineItem): string {
  const borderStyle = item.isPendingConfirmation ? 'border-dashed' : 'border-solid';

  if (item.hasClash) {
    return `${borderStyle} border-2 border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100`;
  }
  if (item.hasAccreditationExpiryWarning) {
    return `${borderStyle} border border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100`;
  }
  if (item.severity === 'critical' || item.severity === 'sfg20_red') {
    return `${borderStyle} border border-rose-300 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/45 text-rose-900 dark:text-rose-100`;
  }
  if (item.severity === 'warning' || item.severity === 'sfg20_amber') {
    return `${borderStyle} border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/45 text-amber-900 dark:text-amber-100`;
  }
  if (item.isPast) {
    return `${borderStyle} border border-[#E5E7EB] dark:border-slate-700 bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-100`;
  }
  return `${borderStyle} border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100`;
}

/**
 * Shared Universal Visual Timeline reused across 4 CAFM scopes:
 * 1. Global Dispatch & Plant Timeline (People & Contractors shift view + Assets & Groups clash view)
 * 2. Single Asset View (Asset 360 continuous track + repeat-fault 30d cue)
 * 3. Grouped Asset View (Asset 360 collapsible parent roll-up + sub-asset tracks)
 * 4. Contractor Profile (History & Schedule grouped by Site/Asset + PO chips, cert dots & accreditation warnings)
 */
export const UniversalVisualTimeline: React.FC<UniversalVisualTimelineProps> = ({
  scopeType,
  scopeId,
  dataset,
  tenantId,
  teamMembers = [],
  changeLogs = [],
  explicitGroups = [],
  aliasRules = [],
  defaultAssetGroupKind = 'explicit',
  activeGroupOverride = null,
  defaultZoom,
  defaultGlobalMode = 'people',
  heading,
  subtitle,
  isLoading = false,
  errorMessage = null,
  onNavigateEntity,
  className = '',
}) => {
  const initialZoom: TimelineZoomRange =
    defaultZoom || (scopeType === 'global' ? 'month' : 'quarter');

  const [zoom, setZoom] = useState<TimelineZoomRange>(initialZoom);
  const [globalMode, setGlobalMode] = useState<GlobalTimelineMode>(defaultGlobalMode);
  const [assetGroupKind, setAssetGroupKind] = useState<AssetGroupKind>(defaultAssetGroupKind);
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [collapsedParentIds, setCollapsedParentIds] = useState<Record<string, boolean>>({});

  const model = useMemo(
    () =>
      buildUniversalTimeline({
        scopeType,
        scopeId,
        zoom,
        globalMode,
        assetGroupKind,
        explicitGroups,
        aliasRules,
        activeGroupOverride,
        anchorDate,
        tenantId,
        dataset,
        teamMembers,
        changeLogs,
      }),
    [
      scopeType,
      scopeId,
      zoom,
      globalMode,
      assetGroupKind,
      explicitGroups,
      aliasRules,
      activeGroupOverride,
      anchorDate,
      tenantId,
      dataset,
      teamMembers,
      changeLogs,
    ]
  );

  const toggleParentCollapse = (parentId: string) => {
    setCollapsedParentIds((prev) => ({ ...prev, [parentId]: !prev[parentId] }));
  };

  const visibleRows = useMemo(
    () =>
      model.rows.filter((row) => {
        if (!row.parentRowId) return true;
        return !collapsedParentIds[row.parentRowId];
      }),
    [model.rows, collapsedParentIds]
  );

  const resolvedHeading =
    heading ||
    (scopeType === 'global'
      ? 'Dispatch & Plant Timeline'
      : scopeType === 'contractor'
      ? 'History & Schedule Timeline'
      : scopeType === 'group'
      ? 'Grouped Plant Visual Timeline'
      : 'Asset Lifecycle Visual Timeline');

  const resolvedSubtitle =
    subtitle ||
    (scopeType === 'global'
      ? globalMode === 'people'
        ? 'Shift & schedule view across engineers and contractors · Past history left of Today, upcoming right.'
        : 'Collapsible plant systems with worst-case exception roll-ups and overlapping-work clash detection.'
      : scopeType === 'contractor'
      ? 'Grouped by Site / Asset with PO chips, certificate dots, dashed Pending Confirmation visits & accreditation expiry gates.'
      : 'Continuous visual track across PPMs, reactive breakdowns, call-outs & modifications with Today divider.');

  return (
    <section
      id={`universal-timeline-${scopeType}`}
      data-universal-timeline={scopeType}
      className={`rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden ${className}`.trim()}
    >
      {/* Header & Controls */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Calendar className="w-4 h-4 text-[#6B7280] shrink-0" />
            <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
              {resolvedHeading}
            </h3>
            <span className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400">
              {model.windowLabel}
            </span>
            {model.repeatFaultCue && (
              <span
                data-repeat-fault-cue="true"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px] font-semibold"
              >
                <Repeat className="w-3 h-3" />
                <span>{model.repeatFaultCue}</span>
              </span>
            )}
            {model.totalClashes > 0 && (
              <span
                data-clash-cue="true"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[11px] font-semibold"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>
                  {model.totalClashes} Schedule Clash{model.totalClashes === 1 ? '' : 'es'}
                </span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#6B7280] dark:text-slate-400">{resolvedSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Global Scope Mode Switcher */}
          {scopeType === 'global' && (
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
              role="tablist"
              aria-label="Global Timeline Mode"
            >
              <button
                id="timeline-mode-people-btn"
                type="button"
                role="tab"
                aria-selected={globalMode === 'people'}
                onClick={() => setGlobalMode('people')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  globalMode === 'people'
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>People &amp; Contractors</span>
              </button>
              <button
                id="timeline-mode-assets-btn"
                type="button"
                role="tab"
                aria-selected={globalMode === 'assets'}
                onClick={() => setGlobalMode('assets')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  globalMode === 'assets'
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>Assets &amp; Groups</span>
              </button>
            </div>
          )}

          {/* Global Plant Timeline Grouping Selector (Explicit | Same Name Site | Category) */}
          {scopeType === 'global' && globalMode === 'assets' && (
            <div
              id="timeline-plant-group-kind-toggle"
              role="radiogroup"
              aria-label="Plant Timeline Grouping Mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
            >
              {(
                [
                  { id: 'explicit' as const, label: 'Explicit' },
                  { id: 'same_name_site' as const, label: 'Same Name' },
                  { id: 'type_category' as const, label: 'Category' },
                ] as const
              ).map((gOpt) => (
                <button
                  key={gOpt.id}
                  id={`timeline-plant-group-${gOpt.id}-btn`}
                  type="button"
                  role="radio"
                  aria-checked={assetGroupKind === gOpt.id}
                  onClick={() => setAssetGroupKind(gOpt.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    assetGroupKind === gOpt.id
                      ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-2xs'
                      : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                  }`}
                >
                  {gOpt.label}
                </button>
              ))}
            </div>
          )}

          {/* Zoom Controls: Day / Week / Month / Quarter / Year */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700"
            role="group"
            aria-label="Timeline Zoom Range"
          >
            {ZOOM_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-timeline-zoom={opt.id}
                onClick={() => setZoom(opt.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  zoom === opt.id
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-900'
                    : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Window Stepper */}
          <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => shiftAnchorDate(prev, zoom, -1))}
              className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
              title="Previous period"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="px-2 py-1 text-[11px] font-semibold text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 border-x border-[#E5E7EB] dark:border-slate-700 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => shiftAnchorDate(prev, zoom, 1))}
              className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] dark:hover:bg-slate-800 cursor-pointer"
              title="Next period"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Contractor Accreditation Expiry Gate Warning */}
      {model.accreditationExpiryWarning && (
        <div
          data-accreditation-warning="true"
          className="px-4 sm:px-5 py-2.5 bg-amber-50/90 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/70 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200"
        >
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-medium">{model.accreditationExpiryWarning}</span>
        </div>
      )}

      {/* Error State */}
      {errorMessage && (
        <div className="p-6 text-center text-xs text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/20">
          {errorMessage}
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && !errorMessage && (
        <div className="p-5 space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="grid grid-cols-12 gap-3 items-center">
              <div className="col-span-3 h-7 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="col-span-9 h-7 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      )}

      {/* Main Timeline Grid */}
      {!isLoading && !errorMessage && (
        <>
          {visibleRows.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-1.5">
              <p className="text-xs font-semibold text-[#111827] dark:text-slate-200">
                No scheduled or historical work inside {model.windowLabel}
              </p>
              <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                Switch zoom to Quarter or Year to view wider historical PPMs, call-outs, and future visits.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[780px]">
                {/* Axis Header */}
                <div className="grid grid-cols-12 border-b border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/60 text-[10px] font-mono text-[#6B7280] dark:text-slate-400">
                  <div className="col-span-3 px-4 py-2 font-sans font-semibold text-[11px] text-[#111827] dark:text-slate-200 border-r border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
                    <span>
                      {scopeType === 'contractor'
                        ? 'Site / Asset'
                        : scopeType === 'global' && globalMode === 'people'
                        ? 'Engineer / Contractor'
                        : 'Asset / Plant Group'}
                    </span>
                    <span className="font-mono font-normal text-[10px] text-[#6B7280]">
                      {model.totalEventsInWindow} items
                    </span>
                  </div>
                  <div className="col-span-9 relative h-8">
                    {model.ticks.map((tick, idx) => {
                      const isRightEdge = tick.pct >= 92;
                      return (
                        <div
                          key={`${tick.label}-${idx}`}
                          style={isRightEdge ? { right: `${Math.max(0, 100 - tick.pct)}%` } : { left: `${tick.pct}%` }}
                          className={`absolute top-0 bottom-0 flex items-center whitespace-nowrap ${
                            isRightEdge
                              ? 'pr-1.5 border-r border-[#E5E7EB]/80 dark:border-slate-800'
                              : 'pl-1.5 border-l border-[#E5E7EB]/80 dark:border-slate-800'
                          }`}
                        >
                          <span className={tick.isMajor ? 'font-bold text-[#111827] dark:text-slate-200' : ''}>
                            {tick.label}
                          </span>
                        </div>
                      );
                    })}
                    {model.todayPct !== null && (
                      <div
                        style={{ left: `${model.todayPct}%` }}
                        className="absolute top-0 bottom-0 z-10 pointer-events-none"
                      >
                        <span className="inline-block -translate-x-1/2 mt-0.5 px-1.5 py-0.5 rounded bg-[#111827] dark:bg-white text-white dark:text-slate-900 text-[9px] font-bold uppercase tracking-wider">
                          Today
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Track Rows */}
                <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                  {visibleRows.map((row) => {
                    const isCollapsed = Boolean(collapsedParentIds[row.id]);
                    const isChild = Boolean(row.parentRowId);
                    const RowIcon =
                      row.rowKind === 'group'
                        ? Layers
                        : row.rowKind === 'contractor'
                        ? Building2
                        : Box;

                    return (
                      <div
                        key={row.id}
                        className={`grid grid-cols-12 items-stretch ${
                          isChild
                            ? 'bg-[#F8F9FA]/60 dark:bg-slate-950/30'
                            : 'bg-white dark:bg-slate-900'
                        }`}
                      >
                        {/* Left Label Column */}
                        <div
                          className={`col-span-3 px-3.5 py-2.5 border-r border-[#E5E7EB] dark:border-slate-800 flex flex-col justify-center gap-1 min-w-0 ${
                            isChild ? 'pl-7' : ''
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {row.isCollapsible && (
                              <button
                                type="button"
                                onClick={() => toggleParentCollapse(row.id)}
                                className="p-0.5 rounded hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-[#6B7280] cursor-pointer shrink-0"
                                title={isCollapsed ? 'Expand sub-assets' : 'Collapse sub-assets'}
                              >
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}

                            {row.avatarInitials ? (
                              <span className="w-5 h-5 rounded-full bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[9px] font-bold text-[#111827] dark:text-slate-100 flex items-center justify-center shrink-0">
                                {row.avatarInitials}
                              </span>
                            ) : (
                              <RowIcon className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                            )}

                            <ExceptionDot status={row.worstCaseSeverity} size="xs" />

                            {row.entityLink && onNavigateEntity ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateEntity(
                                    row.entityLink!.type,
                                    row.entityLink!.id,
                                    row.entityLink!.label
                                  )
                                }
                                className="text-xs font-semibold text-[#111827] dark:text-white hover:underline truncate text-left cursor-pointer"
                                title={row.title}
                              >
                                {row.title}
                              </button>
                            ) : (
                              <span
                                className="text-xs font-semibold text-[#111827] dark:text-white truncate"
                                title={row.title}
                              >
                                {row.title}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#6B7280] dark:text-slate-400">
                            {row.subtitle && <span className="truncate">{row.subtitle}</span>}
                            {typeof row.additiveSpendGbp === 'number' && row.additiveSpendGbp > 0 && (
                              <span className="font-mono font-semibold text-[#111827] dark:text-slate-200">
                                · {formatGbp(row.additiveSpendGbp)}
                              </span>
                            )}
                            {row.worstCaseCue && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 font-semibold">
                                {row.worstCaseCue}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Right Timeline Track */}
                        <div className="col-span-9 relative min-h-[56px] py-2 px-1">
                          {/* Subtle grid guide lines */}
                          {model.ticks.map((tick, idx) => (
                            <div
                              key={`grid-${row.id}-${idx}`}
                              style={{ left: `${tick.pct}%` }}
                              className="absolute top-0 bottom-0 border-l border-[#E5E7EB]/45 dark:border-slate-800/60 pointer-events-none"
                            />
                          ))}

                          {/* Past shaded zone left of Today */}
                          {model.todayPct !== null && (
                            <div
                              style={{ width: `${model.todayPct}%` }}
                              className="absolute top-0 bottom-0 left-0 bg-[#F8F9FA]/55 dark:bg-slate-950/35 pointer-events-none"
                            />
                          )}

                          {/* Vertical Today Divider */}
                          {model.todayPct !== null && (
                            <div
                              data-today-divider="true"
                              style={{ left: `${model.todayPct}%` }}
                              className="absolute top-0 bottom-0 w-[1.5px] bg-[#111827] dark:bg-slate-200 z-10 pointer-events-none"
                            />
                          )}

                          {/* Event Bars */}
                          <div className="relative z-20 space-y-1.5">
                            {row.items.length === 0 ? (
                              <div className="h-8 flex items-center pl-2 text-[10px] text-[#9CA3AF] dark:text-slate-600">
                                Clear schedule in window
                              </div>
                            ) : (
                              row.items.slice(0, 6).map((item) => (
                                <div key={item.id} className="relative h-7 w-full">
                                  <div
                                    style={{
                                      left: `${item.leftPct}%`,
                                      width: `${Math.max(12, item.widthPct)}%`,
                                      maxWidth: `${100 - item.leftPct}%`,
                                    }}
                                    title={item.hoverSummary}
                                    onClick={() => {
                                      if (item.primaryEntity && onNavigateEntity) {
                                        onNavigateEntity(
                                          item.primaryEntity.type,
                                          item.primaryEntity.id,
                                          item.primaryEntity.label
                                        );
                                      }
                                    }}
                                    className={`absolute top-0 bottom-0 rounded-md px-2 flex items-center justify-between gap-1.5 text-[11px] font-medium truncate transition-colors ${getEventBarClasses(
                                      item
                                    )} ${
                                      item.primaryEntity && onNavigateEntity
                                        ? 'cursor-pointer hover:brightness-95'
                                        : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <ExceptionDot status={item.severity} size="xs" />
                                      {item.tradeMatch === 'matched' && (
                                        <span
                                          title="Trade Match"
                                          className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0"
                                        />
                                      )}
                                      <span className="truncate font-semibold">{item.title}</span>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      {item.poChip && (
                                        <EntityChip
                                          type="po"
                                          id={item.poChip.id}
                                          label={item.poChip.label}
                                          size="xs"
                                          className="!py-0 !px-1.5 !text-[9px]"
                                          onClick={
                                            onNavigateEntity
                                              ? () =>
                                                  onNavigateEntity(
                                                    'po',
                                                    item.poChip!.id,
                                                    item.poChip!.label
                                                  )
                                              : undefined
                                          }
                                        />
                                      )}
                                      {item.certificateDot && (
                                        <ExceptionDot
                                          status={item.certificateDot}
                                          size="xs"
                                          title={item.certificateLabel || 'Certificate status'}
                                        />
                                      )}
                                      {item.hasAccreditationExpiryWarning && (
                                        <AlertTriangle
                                          className="w-3 h-3 text-amber-600 shrink-0"
                                          title={item.accreditationWarningLabel}
                                        />
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                            {row.items.length > 6 && (
                              <div className="text-[10px] font-mono text-[#6B7280] pl-2">
                                +{row.items.length - 6} more events in window
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Legend Footer */}
          <div className="px-4 sm:px-5 py-2 border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B7280] dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#111827] dark:bg-slate-200 inline-block" />
                <span>Today Divider (History Left · Upcoming Right)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs border border-dashed border-slate-400 inline-block" />
                <span>Pending Confirmation</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs border-2 border-rose-500 bg-rose-50 inline-block" />
                <span>Schedule Clash</span>
              </span>
              {scopeType === 'global' && globalMode === 'people' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 inline-block" />
                  <span>Trade Match</span>
                </span>
              )}
            </div>
            <span>Click any bar or chip to open its slide-over drawer</span>
          </div>
        </>
      )}
    </section>
  );
};
