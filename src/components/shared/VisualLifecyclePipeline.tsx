import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Filter,
  Flame,
  Layers,
  Plus,
  Search,
  User,
} from 'lucide-react';

export type GenericStageVisualState =
  | 'completed'
  | 'active'
  | 'warning'
  | 'blocked'
  | 'pending'
  | 'skipped';

export interface GenericPipelineStageNode {
  stage: number; // 1..N
  shortLabel: string;
  label: string;
  sublabel: string;
  state: GenericStageVisualState;
  badgeText?: string;
}

export interface GenericPipelinePaperworkLine {
  text: string;
  tone: 'ok' | 'warn' | 'bad' | 'neutral';
  mono?: boolean;
}

export interface GenericPipelineAction {
  id: string;
  label: string;
  tone: 'danger' | 'amber' | 'emerald' | 'primary' | 'neutral';
}

export interface GenericPipelineRow<TMeta = unknown> {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  badgeTag: string;
  badgeTone: 'danger' | 'amber' | 'emerald' | 'neutral';
  assetOrGroupChip?: {
    label: string;
    isGroup?: boolean;
  };
  extraHeroChips?: {
    label: string;
    tone?: 'neutral' | 'emerald' | 'amber' | 'danger';
  }[];
  ownerLabel: string;
  ownerSubLabel?: string;
  isOwnerAlert?: boolean;
  stages: GenericPipelineStageNode[];
  currentStage: number;
  currentStageCaption: string;
  paperworkLines: GenericPipelinePaperworkLine[];
  valuePrimary: string;
  valueSecondary?: string;
  valueTone?: 'neutral' | 'warn' | 'bad' | 'ok';
  nextAction: GenericPipelineAction;
  updatedLabel: string;
  hasException: boolean;
  isBlockedRow?: boolean;
  isWarningRow?: boolean;
  isCompleted: boolean;
  filterTags: string[]; // matched against filterTabs[].id
  searchHaystack: string;
  meta: TMeta;
}

export interface GenericPipelineFilterTab {
  id: string;
  label: string;
  count: number;
  dotTone?: 'rose' | 'amber' | 'emerald';
}

export interface GenericStageDefinition {
  stage: number;
  shortLabel: string;
  title: string;
}

export interface VisualLifecyclePipelineProps<TMeta = unknown> {
  id?: string;
  title: string;
  subtitle: string;
  tableHeading: string;
  columnLabels?: {
    entity?: string;
    owner?: string;
    progress?: string;
    paperwork?: string;
    value?: string;
    action?: string;
  };
  stageDefinitions: GenericStageDefinition[];
  rows: GenericPipelineRow<TMeta>[];
  filterTabs: GenericPipelineFilterTab[];
  defaultFilterTabId?: string;
  primaryCta?: {
    id?: string;
    label: string;
    onClick: () => void;
  };
  secondaryCta?: {
    id?: string;
    label: string;
    onClick: () => void;
  };
  exportCsvFilename?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowAssetChipClick?: (row: GenericPipelineRow<TMeta>) => void;
  onRowOwnerClick?: (row: GenericPipelineRow<TMeta>) => void;
  onStageNodeClick?: (row: GenericPipelineRow<TMeta>, node: GenericPipelineStageNode) => void;
  onNextActionClick?: (row: GenericPipelineRow<TMeta>) => void;
}

export function exportGenericPipelineCsv<TMeta>(
  rows: GenericPipelineRow<TMeta>[],
  filename: string
): void {
  const headers = [
    'Reference',
    'Title',
    'Context',
    'Asset / Group',
    'Owner',
    'Current Stage',
    'Stage Status',
    'Paperwork / Match',
    'Value / Metric',
    'Next Action',
  ];
  const esc = (v: string | number | undefined | null) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [
      r.reference,
      r.title,
      r.subtitle,
      r.assetOrGroupChip?.label || '',
      r.ownerLabel,
      `Stage ${r.currentStage} of ${r.stages.length}`,
      r.currentStageCaption,
      r.paperworkLines.map((l) => l.text).join(' | '),
      r.valuePrimary,
      r.nextAction.label,
    ]
      .map(esc)
      .join(',')
  );
  const csv = [headers.join(','), ...lines].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Reusable site-wide Visual Lifecycle Pipeline (Hero Connected Stepper + Multi-Row Milestone Swimlane Table).
 * Supports 4, 5, 6, or 7 stages consistently across every Estates CAFM module in crisp minimalist light & dark mode.
 */
export function VisualLifecyclePipeline<TMeta = unknown>({
  id,
  title,
  subtitle,
  tableHeading,
  columnLabels,
  stageDefinitions,
  rows,
  filterTabs,
  defaultFilterTabId,
  primaryCta,
  secondaryCta,
  exportCsvFilename,
  emptyTitle = 'No records match this filter',
  emptyDescription = 'Clear your search or stage filter to inspect all live items.',
  onRowAssetChipClick,
  onRowOwnerClick,
  onStageNodeClick,
  onNextActionClick,
}: VisualLifecyclePipelineProps<TMeta>) {
  const [activeTabId, setActiveTabId] = useState<string>(
    defaultFilterTabId || filterTabs[0]?.id || 'all'
  );
  const [stageFilter, setStageFilter] = useState<'all' | number>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(25);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (activeTabId !== 'all' && !row.filterTags.includes(activeTabId)) {
        return false;
      }
      if (stageFilter !== 'all' && row.currentStage !== stageFilter) {
        return false;
      }
      if (!q) return true;
      return row.searchHaystack.includes(q);
    });
  }, [rows, activeTabId, stageFilter, searchQuery]);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleCount),
    [filteredRows, visibleCount]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const def of stageDefinitions) counts[def.stage] = 0;
    for (const r of rows) {
      if (counts[r.currentStage] != null) counts[r.currentStage] += 1;
    }
    return counts;
  }, [rows, stageDefinitions]);

  const heroRow = useMemo(() => {
    if (selectedRowId) {
      const exact = rows.find((r) => r.id === selectedRowId);
      if (exact) return exact;
    }
    const highlighted =
      filteredRows.find((r) => r.isWarningRow && !r.isBlockedRow) ||
      filteredRows.find((r) => r.hasException) ||
      filteredRows[0] ||
      rows[0] ||
      null;
    return highlighted;
  }, [selectedRowId, filteredRows, rows]);

  const stageCount = stageDefinitions.length;

  return (
    <div id={id} className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {primaryCta && (
            <button
              type="button"
              id={primaryCta.id}
              onClick={primaryCta.onClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{primaryCta.label}</span>
            </button>
          )}

          <div className="relative inline-flex items-center">
            <Filter className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Filter pipeline by stage"
              value={stageFilter === 'all' ? 'all' : String(stageFilter)}
              onChange={(e) => {
                setStageFilter(e.target.value === 'all' ? 'all' : Number(e.target.value));
                setVisibleCount(25);
              }}
              className="pl-8 pr-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <option value="all">Filter by Stage ({stageCount})</option>
              {stageDefinitions.map((def) => (
                <option key={def.stage} value={def.stage}>
                  Stage {def.stage}: {def.title} ({stageCounts[def.stage] || 0})
                </option>
              ))}
            </select>
          </div>

          {secondaryCta && (
            <button
              type="button"
              id={secondaryCta.id}
              onClick={secondaryCta.onClick}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <span>{secondaryCta.label}</span>
            </button>
          )}

          {exportCsvFilename && (
            <button
              type="button"
              onClick={() => exportGenericPipelineCsv(filteredRows, exportCsvFilename)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#6B7280]" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* HERO CONNECTED STEPPER CARD */}
      {heroRow && (
        <section
          data-pipeline-hero="true"
          className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 shadow-2xs space-y-5 ${
            heroRow.isBlockedRow
              ? 'border-rose-300 dark:border-rose-800'
              : heroRow.isWarningRow
              ? 'border-amber-200 dark:border-amber-800/80'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          {/* Top Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                  heroRow.badgeTone === 'danger'
                    ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                    : heroRow.badgeTone === 'amber'
                    ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    : heroRow.badgeTone === 'emerald'
                    ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700'
                }`}
              >
                {heroRow.badgeTag}
              </span>

              <h2 className="text-sm sm:text-base font-bold text-[#111827] dark:text-white truncate">
                <span className="font-mono">{heroRow.reference}</span> · {heroRow.title}
              </h2>

              {heroRow.assetOrGroupChip && (
                <button
                  type="button"
                  onClick={() => onRowAssetChipClick?.(heroRow)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                >
                  {heroRow.assetOrGroupChip.isGroup && (
                    <Layers className="w-3 h-3 text-teal-600 shrink-0" />
                  )}
                  <span>{heroRow.assetOrGroupChip.label}</span>
                </button>
              )}

              {(heroRow.extraHeroChips || []).map((chip, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${
                    chip.tone === 'emerald'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : chip.tone === 'amber'
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                      : chip.tone === 'danger'
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      : 'bg-[#F8F9FA] dark:bg-slate-800 border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200'
                  }`}
                >
                  {chip.label}
                </span>
              ))}
            </div>

            <span className="text-[11px] text-[#6B7280] dark:text-slate-400 shrink-0">
              {heroRow.updatedLabel}
            </span>
          </div>

          {/* Connected N-Step Horizontal Progress Stepper */}
          <div className="overflow-x-auto pb-1">
            <div
              className="grid relative min-w-[680px]"
              style={{ gridTemplateColumns: `repeat(${heroRow.stages.length}, minmax(0, 1fr))` }}
            >
              {heroRow.stages.map((node, idx) => {
                const prevNode = idx > 0 ? heroRow.stages[idx - 1] : null;
                const nextNode = idx < heroRow.stages.length - 1 ? heroRow.stages[idx + 1] : null;
                const leftFilled =
                  prevNode &&
                  (prevNode.state === 'completed' || prevNode.state === 'skipped') &&
                  node.state !== 'pending';
                const rightFilled =
                  nextNode &&
                  (node.state === 'completed' || node.state === 'skipped') &&
                  nextNode.state !== 'pending';
                const rightWarning =
                  nextNode &&
                  (node.state === 'completed' || node.state === 'skipped') &&
                  (nextNode.state === 'warning' || nextNode.state === 'blocked');

                return (
                  <button
                    key={node.stage}
                    type="button"
                    onClick={() => onStageNodeClick?.(heroRow, node)}
                    title={`Click to inspect Stage ${node.stage}: ${node.label}`}
                    className="group relative flex flex-col items-center text-center px-1.5 cursor-pointer focus:outline-none"
                  >
                    {idx > 0 && (
                      <div
                        className={`absolute top-4 left-0 right-1/2 h-[2px] ${
                          leftFilled
                            ? node.state === 'blocked'
                              ? 'bg-rose-400'
                              : node.state === 'warning'
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                            : 'bg-[#E5E7EB] dark:bg-slate-800'
                        }`}
                      />
                    )}

                    {idx < heroRow.stages.length - 1 && (
                      <div
                        className={`absolute top-4 left-1/2 right-0 h-[2px] ${
                          rightWarning
                            ? nextNode?.state === 'blocked'
                              ? 'bg-rose-400'
                              : 'bg-amber-400'
                            : rightFilled
                            ? 'bg-emerald-500'
                            : 'bg-[#E5E7EB] dark:bg-slate-800'
                        }`}
                      />
                    )}

                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-transform group-hover:scale-105 ${
                        node.state === 'completed'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : node.state === 'skipped'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                          : node.state === 'blocked'
                          ? 'bg-rose-600 text-white ring-4 ring-rose-100 dark:ring-rose-950/80'
                          : node.state === 'warning'
                          ? 'bg-amber-500 text-white ring-4 ring-amber-100 dark:ring-amber-950/80 animate-pulse'
                          : node.state === 'active'
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border-2 border-emerald-600 ring-4 ring-emerald-50 dark:ring-emerald-950/60'
                          : 'bg-white dark:bg-slate-900 text-[#6B7280] dark:text-slate-400 border border-[#D1D5DB] dark:border-slate-700'
                      }`}
                    >
                      {node.state === 'completed' ? (
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      ) : node.state === 'blocked' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <span className="font-mono">{node.stage}</span>
                      )}
                    </div>

                    <div
                      className={`mt-2.5 text-xs font-bold leading-snug ${
                        node.state === 'blocked'
                          ? 'text-rose-700 dark:text-rose-400'
                          : node.state === 'pending'
                          ? 'text-[#6B7280] dark:text-slate-400 font-medium'
                          : 'text-[#111827] dark:text-white'
                      }`}
                    >
                      {node.label}
                    </div>

                    {node.state === 'warning' && node.badgeText ? (
                      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold">
                        <Flame className="w-3 h-3 text-amber-600 shrink-0" />
                        <span>{node.badgeText}</span>
                      </span>
                    ) : node.state === 'blocked' ? (
                      <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                        {node.badgeText || node.sublabel}
                      </span>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-[#6B7280] dark:text-slate-400">
                        {node.sublabel}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* MULTI-ROW SWIMLANE TABLE CARD */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">{tableHeading}</h2>

            <div className="inline-flex flex-wrap items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-0.5 border border-[#E5E7EB] dark:border-slate-800">
              {filterTabs.map((tab) => {
                const active = activeTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setVisibleCount(25);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-2xs'
                        : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                    }`}
                  >
                    <span>
                      {tab.label} ({tab.count})
                    </span>
                    {tab.dotTone && tab.count > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          tab.dotTone === 'rose'
                            ? 'bg-rose-500'
                            : tab.dotTone === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(25);
                }}
                placeholder="Search table…"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-white outline-none focus:border-slate-400"
              />
            </div>

            <select
              aria-label="Filter rows by stage"
              value={stageFilter === 'all' ? 'all' : String(stageFilter)}
              onChange={(e) => {
                setStageFilter(e.target.value === 'all' ? 'all' : Number(e.target.value));
                setVisibleCount(25);
              }}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Stage: All</option>
              {stageDefinitions.map((def) => (
                <option key={def.stage} value={def.stage}>
                  Stage {def.stage}: {def.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <div className="text-sm font-bold text-[#111827] dark:text-white">{emptyTitle}</div>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">{emptyDescription}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <tr>
                  <th className="px-2.5 py-2.5 font-semibold">
                    {columnLabels?.entity || 'Record & Asset'}
                  </th>
                  <th className="px-2.5 py-2.5 font-semibold">
                    {columnLabels?.owner || 'Owner / Supplier'}
                  </th>
                  <th className="px-2.5 py-2.5 font-semibold">
                    {columnLabels?.progress || `Pipeline Stages (1 to ${stageCount})`}
                  </th>
                  <th className="px-2 py-2.5 font-semibold">
                    {columnLabels?.paperwork || 'Status & Paperwork'}
                  </th>
                  <th className="px-2 py-2.5 font-semibold text-right">
                    {columnLabels?.value || 'Value'}
                  </th>
                  <th className="px-2.5 py-2.5 font-semibold text-right">
                    {columnLabels?.action || 'Next Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {visibleRows.map((row) => {
                  const isSelected = heroRow?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedRowId(row.id)}
                      className={`transition-colors cursor-pointer ${
                        row.isBlockedRow
                          ? 'bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-50 dark:hover:bg-rose-950/45'
                          : row.isWarningRow
                          ? 'bg-amber-50/40 dark:bg-amber-950/15 hover:bg-amber-50/70'
                          : isSelected
                          ? 'bg-slate-50/90 dark:bg-slate-800/50'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      {/* 1. ENTITY & ASSET / GROUP */}
                      <td className="px-2.5 py-3 max-w-[205px]">
                        <div className="font-bold text-[#111827] dark:text-white truncate">
                          <span className="font-mono">{row.reference}</span> · {row.title}
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                          {row.subtitle}
                        </div>
                        {row.assetOrGroupChip && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRowAssetChipClick?.(row);
                            }}
                            title={row.assetOrGroupChip.label}
                            className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 font-mono text-[10px] font-semibold text-[#111827] dark:text-slate-200 hover:border-slate-400 cursor-pointer max-w-[195px] overflow-hidden"
                          >
                            {row.assetOrGroupChip.isGroup && (
                              <Layers className="w-3 h-3 text-teal-600 shrink-0" />
                            )}
                            <span className="truncate min-w-0">{row.assetOrGroupChip.label}</span>
                          </button>
                        )}
                      </td>

                      {/* 2. OWNER / SUPPLIER */}
                      <td className="px-2.5 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRowOwnerClick?.(row);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer max-w-[168px] ${
                            row.isOwnerAlert || row.isBlockedRow
                              ? 'bg-rose-100/80 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                              : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {row.isOwnerAlert || row.isBlockedRow ? (
                            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                          ) : (
                            <User className="w-3 h-3 text-[#6B7280] shrink-0" />
                          )}
                          <span className="truncate">{row.ownerLabel}</span>
                        </button>
                        {row.ownerSubLabel && (
                          <div className="text-[10px] text-[#6B7280] dark:text-slate-400 mt-0.5 pl-1 truncate max-w-[165px]">
                            {row.ownerSubLabel}
                          </div>
                        )}
                      </td>

                      {/* 3. COMPACT N-NODE PROGRESS BAR */}
                      <td className="px-2.5 py-3 min-w-[175px]">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center">
                            {row.stages.map((node, idx) => (
                              <React.Fragment key={node.stage}>
                                {idx > 0 && (
                                  <div
                                    className={`${row.stages.length >= 6 ? 'w-2.5' : 'w-4'} h-[2px] ${
                                      row.stages[idx - 1].state === 'completed' ||
                                      row.stages[idx - 1].state === 'skipped'
                                        ? node.state === 'blocked'
                                          ? 'bg-rose-400'
                                          : node.state === 'warning'
                                          ? 'bg-amber-400'
                                          : node.state !== 'pending'
                                          ? 'bg-emerald-500'
                                          : 'bg-[#E5E7EB] dark:bg-slate-700'
                                        : 'bg-[#E5E7EB] dark:bg-slate-700'
                                    }`}
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onStageNodeClick?.(row, node);
                                  }}
                                  title={`Stage ${node.stage}: ${node.label} (${node.sublabel})`}
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-110 cursor-pointer ${
                                    node.state === 'completed'
                                      ? 'bg-emerald-600 text-white'
                                      : node.state === 'skipped'
                                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                                      : node.state === 'blocked'
                                      ? 'bg-rose-600 text-white ring-2 ring-rose-200 dark:ring-rose-900'
                                      : node.state === 'warning'
                                      ? 'bg-amber-500 text-white ring-2 ring-amber-200 dark:ring-amber-900'
                                      : node.state === 'active'
                                      ? 'bg-white dark:bg-slate-900 text-emerald-600 border-2 border-emerald-600'
                                      : 'bg-white dark:bg-slate-900 border border-[#D1D5DB] dark:border-slate-700'
                                  }`}
                                >
                                  {node.state === 'completed' || node.state === 'skipped' ? (
                                    <Check className="w-3 h-3 stroke-[2.75]" />
                                  ) : node.state === 'blocked' ? (
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                  ) : node.state === 'active' ? (
                                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                  ) : node.state === 'warning' ? (
                                    <span className="w-2 h-2 rounded-full bg-white" />
                                  ) : null}
                                </button>
                              </React.Fragment>
                            ))}
                          </div>
                          <div
                            className={`text-[10px] font-semibold truncate max-w-[185px] ${
                              row.isBlockedRow
                                ? 'text-rose-700 dark:text-rose-400 font-bold'
                                : row.stages.some((s) => s.state === 'warning')
                                ? 'text-amber-700 dark:text-amber-400 font-bold'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {row.currentStageCaption}
                          </div>
                        </div>
                      </td>

                      {/* 4. PAPERWORK / 3-WAY MATCH */}
                      <td className="px-2 py-3 whitespace-nowrap">
                        <div className="space-y-0.5 text-[10px] leading-tight">
                          {row.paperworkLines.map((line, i) => (
                            <div
                              key={i}
                              className={`${line.mono ? 'font-mono' : ''} ${
                                line.tone === 'bad'
                                  ? 'text-rose-700 dark:text-rose-400 font-bold'
                                  : line.tone === 'warn'
                                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                  : line.tone === 'ok'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : 'text-[#6B7280] dark:text-slate-400'
                              }`}
                            >
                              {line.text}
                            </div>
                          ))}
                        </div>
                      </td>

                      {/* 5. VALUE / METRIC */}
                      <td className="px-2 py-3 text-right whitespace-nowrap">
                        <div
                          className={`font-mono font-bold tabular-nums ${
                            row.valueTone === 'bad'
                              ? 'text-rose-700 dark:text-rose-400'
                              : row.valueTone === 'warn'
                              ? 'text-amber-700 dark:text-amber-400'
                              : row.valueTone === 'ok'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#111827] dark:text-white'
                          }`}
                        >
                          {row.valuePrimary}
                        </div>
                        {row.valueSecondary && (
                          <div
                            className={`text-[10px] font-semibold ${
                              row.valueTone === 'bad'
                                ? 'text-rose-600 dark:text-rose-400'
                                : row.valueTone === 'warn'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[#6B7280] dark:text-slate-400'
                            }`}
                          >
                            {row.valueSecondary}
                          </div>
                        )}
                      </td>

                      {/* 6. 1-CLICK NEXT ACTION */}
                      <td className="px-2.5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNextActionClick?.(row);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            row.nextAction.tone === 'danger'
                              ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-2xs'
                              : row.nextAction.tone === 'emerald'
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                              : row.nextAction.tone === 'amber'
                              ? 'bg-white dark:bg-slate-950 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                              : row.nextAction.tone === 'primary'
                              ? 'bg-[#111827] dark:bg-teal-600 hover:bg-slate-800 text-white'
                              : 'bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#111827] dark:text-slate-100 border border-[#E5E7EB] dark:border-slate-700'
                          }`}
                        >
                          {row.nextAction.label}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {visibleRows.length < filteredRows.length && (
              <div className="px-4 py-3 border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA]/70 dark:bg-slate-950/50 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6B7280] dark:text-slate-400">
                  Showing {visibleRows.length} of {filteredRows.length} items
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 25)}
                  className="px-3 py-1.5 rounded-lg font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
                >
                  Load 25 more
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
