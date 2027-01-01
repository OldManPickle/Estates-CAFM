import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Filter,
  Flame,
  Plus,
  Search,
  User,
  Wrench,
} from 'lucide-react';
import type {
  AssetItem,
  CalloutRecord,
  ComplianceDocument,
  ContractorQuote,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  PermitToWorkRecord,
  PersonalJob,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  PIPELINE_STAGE_DEFINITIONS,
  buildJobLifecyclePipeline,
  buildJobLifecyclePipelineCsv,
  type PipelineStageNode,
  type PipelineStageNumber,
  type UnifiedPipelineJobRow,
} from '../../utils/jobLifecyclePipelineEngine';
import type { PurchaseOrderPrefillContext } from '../finance/PurchaseOrderModal';

export interface VisualJobLifecyclePipelineViewProps {
  companyName: string;
  reactiveJobs: ReactiveBreakdownJob[];
  callouts: CalloutRecord[];
  personalJobs?: PersonalJob[];
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  permitsToWork: PermitToWorkRecord[];
  siteVisits: ContractorSiteVisitRecord[];
  documents: ComplianceDocument[];
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  canManageCommercial?: boolean;
  onLogNewJob?: () => void;
  onInspectReactiveJob?: (job: ReactiveBreakdownJob) => void;
  onInspectCallout?: (callout: CalloutRecord) => void;
  onOpenAsset?: (assetCodeOrId: string) => void;
  onOpenContractorPassport?: (contractor: ContractorSupplier) => void;
  onOpenQuote?: (quote: ContractorQuote) => void;
  onOpenPurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onApprovePurchaseOrder?: (po: PurchaseOrderRecord) => void;
  onRaisePurchaseOrder?: (prefill: PurchaseOrderPrefillContext) => void;
  onOpenPermitsGate?: () => void;
  onOpenDocumentVault?: () => void;
  onOpenPersonalJobs?: () => void;
}

type OwnershipTab = 'all' | 'in_house' | 'contractor' | 'exceptions' | 'completed';

function formatRelativeUpdated(iso?: string): string {
  if (!iso) return 'Just now';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Recently';
  const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMins < 1) return 'Updated just now';
  if (diffMins < 60) return `Updated ${diffMins} min${diffMins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(diffMins / 60);
  if (hrs < 24) return `Updated ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Updated ${days}d ago`;
}

function formatGbpWhole(value: number): string {
  return `£${Math.round(value).toLocaleString('en-GB')}`;
}

export const VisualJobLifecyclePipelineView: React.FC<VisualJobLifecyclePipelineViewProps> = ({
  companyName,
  reactiveJobs,
  callouts,
  personalJobs = [],
  quotes,
  purchaseOrders,
  permitsToWork,
  siteVisits,
  documents,
  assets,
  contractors,
  canManageCommercial = true,
  onLogNewJob,
  onInspectReactiveJob,
  onInspectCallout,
  onOpenAsset,
  onOpenContractorPassport,
  onOpenQuote,
  onOpenPurchaseOrder,
  onApprovePurchaseOrder,
  onRaisePurchaseOrder,
  onOpenPermitsGate,
  onOpenDocumentVault,
  onOpenPersonalJobs,
}) => {
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipTab>('all');
  const [stageFilter, setStageFilter] = useState<'all' | PipelineStageNumber>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(25);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  // Tick every 30s so live 60-minute Hot Works Fire-Watch timers update automatically
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const snapshot = useMemo(
    () =>
      buildJobLifecyclePipeline({
        reactiveJobs,
        callouts,
        personalJobs,
        quotes,
        purchaseOrders,
        permitsToWork,
        siteVisits,
        documents,
        assets,
        contractors,
        now: nowTick,
      }),
    [
      reactiveJobs,
      callouts,
      personalJobs,
      quotes,
      purchaseOrders,
      permitsToWork,
      siteVisits,
      documents,
      assets,
      contractors,
      nowTick,
    ]
  );

  const liveCounts = useMemo(() => {
    const activeRows = snapshot.rows.filter((r) => !r.isCompleted || r.hasException);
    return {
      activeAll: activeRows.length,
      activeInHouse: activeRows.filter((r) => r.ownershipType === 'in_house').length,
      activeContractor: activeRows.filter((r) => r.ownershipType === 'contractor').length,
      exceptions: activeRows.filter((r) => r.hasException).length,
      completed: snapshot.rows.filter((r) => r.isCompleted && !r.hasException).length,
    };
  }, [snapshot.rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.rows.filter((row) => {
      if (ownershipFilter === 'completed') {
        if (!row.isCompleted) return false;
      } else {
        if (row.isCompleted && !row.hasException) return false;
        if (ownershipFilter === 'in_house' && row.ownershipType !== 'in_house') return false;
        if (ownershipFilter === 'contractor' && row.ownershipType !== 'contractor') return false;
        if (ownershipFilter === 'exceptions' && !row.hasException) return false;
      }
      if (stageFilter !== 'all' && row.currentStage !== stageFilter) return false;
      if (!q) return true;
      return [
        row.reference,
        row.title,
        row.building,
        row.location,
        row.assetCode,
        row.ownerLabel,
        row.currentStageCaption,
        row.purchaseOrder?.poNumber,
        row.permit?.permitNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [snapshot.rows, ownershipFilter, stageFilter, searchQuery]);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleCount),
    [filteredRows, visibleCount]
  );

  // Hero job selection: default to the live Hot Works Fire-Watch job or highest-priority active job
  const heroRow: UnifiedPipelineJobRow | null = useMemo(() => {
    if (selectedRowId) {
      const exact = snapshot.rows.find((r) => r.id === selectedRowId);
      if (exact) return exact;
    }
    const fireWatch = filteredRows.find((r) => r.permit?.status === 'fire_watch');
    if (fireWatch) return fireWatch;
    return filteredRows[0] || snapshot.rows[0] || null;
  }, [selectedRowId, filteredRows, snapshot.rows]);

  const handleExportCsv = () => {
    const csv = buildJobLifecyclePipelineCsv(filteredRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${companyName.replace(/[^a-zA-Z0-9]+/g, '_')}_Job_Lifecycle_Pipeline_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenRowCore = (row: UnifiedPipelineJobRow) => {
    if (row.reactiveJob && onInspectReactiveJob) {
      onInspectReactiveJob(row.reactiveJob);
      return;
    }
    if (row.callout && onInspectCallout) {
      onInspectCallout(row.callout);
      return;
    }
    if (row.personalJob && onOpenPersonalJobs) {
      onOpenPersonalJobs();
      return;
    }
    if ((row.permit || row.siteVisit) && onOpenPermitsGate) {
      onOpenPermitsGate();
    }
  };

  const handleStageNodeClick = (row: UnifiedPipelineJobRow, stage: PipelineStageNode) => {
    switch (stage.stage) {
      case 1:
      case 2:
        handleOpenRowCore(row);
        break;
      case 3:
        if (row.primaryQuote && onOpenQuote) {
          onOpenQuote(row.primaryQuote);
        } else {
          handleOpenRowCore(row);
        }
        break;
      case 4:
        if (row.purchaseOrder && onOpenPurchaseOrder) {
          onOpenPurchaseOrder(row.purchaseOrder);
        } else if (canManageCommercial && onRaisePurchaseOrder && row.ownershipType === 'contractor') {
          onRaisePurchaseOrder({
            sourceType: 'reactive',
            title: `${row.reference} — ${row.title}`.slice(0, 120),
            contractorId: row.contractor?.id,
            contractorName: row.contractor?.companyName,
            assetId: row.asset?.id,
            assetCode: row.assetCode || undefined,
            building: row.building,
            reactiveJobId: row.reactiveJob?.id,
            reactiveJobRef: row.reactiveJob?.referenceNumber,
            calloutId: row.callout?.id,
            calloutRef: row.callout?.referenceNumber,
          });
        } else {
          handleOpenRowCore(row);
        }
        break;
      case 5:
        if ((row.permit || row.siteVisit) && onOpenPermitsGate) {
          onOpenPermitsGate();
        } else {
          handleOpenRowCore(row);
        }
        break;
      case 6:
        if (row.assetCode && onOpenAsset) {
          onOpenAsset(row.asset?.id || row.assetCode);
        } else if (onOpenDocumentVault) {
          onOpenDocumentVault();
        } else {
          handleOpenRowCore(row);
        }
        break;
      case 7:
        if (row.purchaseOrder && onOpenPurchaseOrder) {
          onOpenPurchaseOrder(row.purchaseOrder);
        } else {
          handleOpenRowCore(row);
        }
        break;
    }
  };

  const handleNextActionClick = (row: UnifiedPipelineJobRow, e: React.MouseEvent) => {
    e.stopPropagation();
    switch (row.nextAction.kind) {
      case 'resolve_block':
      case 'view_ptw':
        if (onOpenPermitsGate) {
          onOpenPermitsGate();
          return;
        }
        handleOpenRowCore(row);
        return;
      case 'approve_quote':
        if (row.primaryQuote && onOpenQuote) {
          onOpenQuote(row.primaryQuote);
          return;
        }
        handleOpenRowCore(row);
        return;
      case 'approve_po':
        if (row.purchaseOrder && onApprovePurchaseOrder && row.purchaseOrder.status === 'pending_approval') {
          onApprovePurchaseOrder(row.purchaseOrder);
          return;
        }
        if (row.purchaseOrder && onOpenPurchaseOrder) {
          onOpenPurchaseOrder(row.purchaseOrder);
          return;
        }
        handleOpenRowCore(row);
        return;
      case 'raise_po':
        if (canManageCommercial && onRaisePurchaseOrder) {
          onRaisePurchaseOrder({
            sourceType: 'reactive',
            title: `${row.reference} — ${row.title}`.slice(0, 120),
            contractorId: row.contractor?.id,
            contractorName: row.contractor?.companyName,
            assetId: row.asset?.id,
            assetCode: row.assetCode || undefined,
            building: row.building,
            reactiveJobId: row.reactiveJob?.id,
            reactiveJobRef: row.reactiveJob?.referenceNumber,
            calloutId: row.callout?.id,
            calloutRef: row.callout?.referenceNumber,
          });
          return;
        }
        handleOpenRowCore(row);
        return;
      case 'sign_off_cert':
        if (row.reactiveJob && onInspectReactiveJob) {
          onInspectReactiveJob(row.reactiveJob);
          return;
        }
        if (row.assetCode && onOpenAsset) {
          onOpenAsset(row.asset?.id || row.assetCode);
          return;
        }
        onOpenDocumentVault?.();
        return;
      case 'review_invoice':
        if (row.purchaseOrder && onOpenPurchaseOrder) {
          onOpenPurchaseOrder(row.purchaseOrder);
          return;
        }
        handleOpenRowCore(row);
        return;
      default:
        handleOpenRowCore(row);
    }
  };

  return (
    <div id="visual-job-lifecycle-pipeline-view" className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827] dark:text-white">
            Visual Job Lifecycle Pipeline — End-to-End Tracker
          </h1>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
            Track every in-house and contractor job across all 7 operational, safety, and commercial stages
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onLogNewJob && (
            <button
              type="button"
              id="pipeline-log-new-job-btn"
              onClick={onLogNewJob}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log New Job</span>
            </button>
          )}

          <div className="relative inline-flex items-center">
            <Filter className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Filter pipeline by stage"
              value={stageFilter === 'all' ? 'all' : String(stageFilter)}
              onChange={(e) =>
                setStageFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as PipelineStageNumber))
              }
              className="pl-8 pr-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
            >
              <option value="all">Filter by Stage (7)</option>
              {PIPELINE_STAGE_DEFINITIONS.map((def) => (
                <option key={def.stage} value={def.stage}>
                  Stage {def.stage}: {def.title} ({snapshot.counts.byStage[def.stage]})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            id="pipeline-export-csv-btn"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-100 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#6B7280]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* HERO TOP CARD: Expanded 7-Step Connected Visual Progress Stepper */}
      {heroRow ? (
        <section
          id="pipeline-hero-stepper-card"
          className={`rounded-2xl bg-white dark:bg-slate-900 border p-5 shadow-2xs space-y-5 ${
            heroRow.stages.some((s) => s.state === 'blocked')
              ? 'border-rose-300 dark:border-rose-800'
              : 'border-[#E5E7EB] dark:border-slate-800'
          }`}
        >
          {/* Top Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                  heroRow.stages.some((s) => s.state === 'blocked')
                    ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                    : heroRow.urgency === 'Critical' || heroRow.urgency === 'High'
                    ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-[#111827] dark:text-slate-200 border border-[#E5E7EB] dark:border-slate-700'
                }`}
              >
                {heroRow.urgency.toUpperCase()} · {heroRow.ownershipType === 'contractor' ? 'CONTRACTOR' : 'IN-HOUSE'}
              </span>

              <h2 className="text-sm sm:text-base font-bold text-[#111827] dark:text-white truncate">
                <span className="font-mono">{heroRow.reference}</span> · {heroRow.title}{' '}
                <span className="font-semibold text-[#6B7280] dark:text-slate-400">
                  ({heroRow.building})
                </span>
              </h2>

              {heroRow.assetCode && (
                <button
                  type="button"
                  onClick={() => onOpenAsset?.(heroRow.asset?.id || heroRow.assetCode!)}
                  className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                >
                  Asset: {heroRow.assetCode}
                </button>
              )}

              {heroRow.hasCommercialValue && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[#111827] dark:text-slate-200">
                  Cost: {formatGbpWhole(heroRow.valueGbp)}
                </span>
              )}
            </div>

            <span className="text-[11px] text-[#6B7280] dark:text-slate-400 shrink-0">
              {formatRelativeUpdated(heroRow.updatedAt)}
            </span>
          </div>

          {/* 7-Step Horizontal Connected Visual Progress Stepper */}
          <div className="overflow-x-auto pb-1">
            <div className="grid grid-cols-7 min-w-[820px] relative">
              {heroRow.stages.map((node, idx) => {
                const prevNode = idx > 0 ? heroRow.stages[idx - 1] : null;
                const nextNode = idx < heroRow.stages.length - 1 ? heroRow.stages[idx + 1] : null;
                const leftLineFilled =
                  prevNode &&
                  (prevNode.state === 'completed' || prevNode.state === 'skipped_inhouse') &&
                  node.state !== 'pending';
                const rightLineFilled =
                  nextNode &&
                  (node.state === 'completed' || node.state === 'skipped_inhouse') &&
                  nextNode.state !== 'pending';
                const rightLineWarning =
                  nextNode &&
                  (node.state === 'completed' || node.state === 'skipped_inhouse') &&
                  (nextNode.state === 'warning' || nextNode.state === 'blocked');

                return (
                  <button
                    key={node.stage}
                    type="button"
                    onClick={() => handleStageNodeClick(heroRow, node)}
                    title={`Click to open Stage ${node.stage}: ${node.label}`}
                    className="group relative flex flex-col items-center text-center px-1.5 cursor-pointer focus:outline-none"
                  >
                    {/* Left Half Connector Line */}
                    {idx > 0 && (
                      <div
                        className={`absolute top-4 left-0 right-1/2 h-[2px] ${
                          leftLineFilled
                            ? node.state === 'blocked'
                              ? 'bg-rose-400'
                              : node.state === 'warning'
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                            : 'bg-[#E5E7EB] dark:bg-slate-800'
                        }`}
                      />
                    )}

                    {/* Right Half Connector Line */}
                    {idx < heroRow.stages.length - 1 && (
                      <div
                        className={`absolute top-4 left-1/2 right-0 h-[2px] ${
                          rightLineWarning
                            ? nextNode?.state === 'blocked'
                              ? 'bg-rose-400'
                              : 'bg-amber-400'
                            : rightLineFilled
                            ? 'bg-emerald-500'
                            : 'bg-[#E5E7EB] dark:bg-slate-800'
                        }`}
                      />
                    )}

                    {/* Circular Stage Node */}
                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-transform group-hover:scale-105 ${
                        node.state === 'completed'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : node.state === 'skipped_inhouse'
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

                    {/* Stage Label */}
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

                    {/* Stage Sublabel / Pill */}
                    {node.state === 'warning' && node.badgeText ? (
                      <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold">
                        <Flame className="w-3 h-3 text-amber-600 shrink-0" />
                        <span>{node.badgeText}</span>
                      </span>
                    ) : node.state === 'blocked' ? (
                      <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                        {node.sublabel}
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
      ) : null}

      {/* BOTTOM MULTI-ROW VISUAL SWIMLANE TABLE */}
      <section
        id="pipeline-swimlane-table-card"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 overflow-hidden shadow-2xs"
      >
        {/* Table Toolbar */}
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">
              All Active Jobs by Stage ({liveCounts.activeAll} Live)
            </h2>

            {/* Segmented Filter Pills */}
            <div className="inline-flex flex-wrap items-center rounded-lg bg-[#F3F4F6] dark:bg-slate-950 p-0.5 border border-[#E5E7EB] dark:border-slate-800">
              {(
                [
                  { id: 'all' as const, label: `All (${liveCounts.activeAll})` },
                  { id: 'in_house' as const, label: `In-House (${liveCounts.activeInHouse})` },
                  { id: 'contractor' as const, label: `Contractor (${liveCounts.activeContractor})` },
                  { id: 'exceptions' as const, label: `Exceptions (${liveCounts.exceptions})`, dot: liveCounts.exceptions > 0 },
                  { id: 'completed' as const, label: `Completed (${liveCounts.completed})` },
                ]
              ).map((tab) => {
                const active = ownershipFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    id={`pipeline-filter-${tab.id}`}
                    onClick={() => {
                      setOwnershipFilter(tab.id);
                      setVisibleCount(25);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white shadow-2xs'
                        : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.dot && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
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
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search table…"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-white outline-none focus:border-slate-400"
              />
            </div>

            <select
              aria-label="Filter table by stage"
              value={stageFilter === 'all' ? 'all' : String(stageFilter)}
              onChange={(e) =>
                setStageFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as PipelineStageNumber))
              }
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-[#E5E7EB] dark:border-slate-700 rounded-lg text-[#111827] dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Stage: All</option>
              {PIPELINE_STAGE_DEFINITIONS.map((def) => (
                <option key={def.stage} value={def.stage}>
                  Stage {def.stage}: {def.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Swimlane Rows Table */}
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wrench className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-[#111827] dark:text-white">
              No jobs match this stage or filter
            </div>
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              Clear your search or stage filter, or click <strong>Log New Job</strong> to create a new job.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] dark:bg-slate-950/70 border-b border-[#E5E7EB] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Job &amp; Asset</th>
                  <th className="px-3 py-2.5 font-semibold">Owner</th>
                  <th className="px-3 py-2.5 font-semibold">Pipeline Stages (1 to 7)</th>
                  <th className="px-3 py-2.5 font-semibold">Paperwork</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Value</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {visibleRows.map((row) => {
                  const isSelected = heroRow?.id === row.id;
                  const isBlockedRow = row.stages.some((s) => s.state === 'blocked');

                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedRowId(row.id)}
                      className={`transition-colors cursor-pointer ${
                        isBlockedRow
                          ? 'bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-50 dark:hover:bg-rose-950/45'
                          : isSelected
                          ? 'bg-slate-50/90 dark:bg-slate-800/50'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      {/* 1. JOB & ASSET */}
                      <td className="px-4 py-3.5 max-w-[260px]">
                        <div className="font-bold text-[#111827] dark:text-white truncate">
                          <span className="font-mono">{row.reference}</span> · {row.title}
                        </div>
                        <div className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                          {row.building}
                          {row.location ? ` · ${row.location}` : ''}
                        </div>
                        {row.assetCode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenAsset?.(row.asset?.id || row.assetCode!);
                            }}
                            className="mt-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 font-mono text-[10px] font-semibold text-[#111827] dark:text-slate-200 hover:border-slate-400 cursor-pointer"
                          >
                            {row.assetCode}
                          </button>
                        )}
                      </td>

                      {/* 2. OWNER */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (row.contractor && onOpenContractorPassport) {
                              onOpenContractorPassport(row.contractor);
                            } else {
                              handleOpenRowCore(row);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer max-w-[195px] ${
                            isBlockedRow
                              ? 'bg-rose-100/80 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                              : 'bg-[#F8F9FA] dark:bg-slate-800 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {isBlockedRow ? (
                            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                          ) : (
                            <User className="w-3 h-3 text-[#6B7280] shrink-0" />
                          )}
                          <span className="truncate">{row.ownerLabel}</span>
                        </button>
                      </td>

                      {/* 3. COMPACT 7-NODE VISUAL MILESTONE PIPELINE BAR */}
                      <td className="px-3 py-3.5 min-w-[235px]">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center">
                            {row.stages.map((node, idx) => (
                              <React.Fragment key={node.stage}>
                                {idx > 0 && (
                                  <div
                                    className={`w-4 h-[2px] ${
                                      row.stages[idx - 1].state === 'completed' ||
                                      row.stages[idx - 1].state === 'skipped_inhouse'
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
                                    handleStageNodeClick(row, node);
                                  }}
                                  title={`Stage ${node.stage}: ${node.label} (${node.sublabel})`}
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-110 cursor-pointer ${
                                    node.state === 'completed'
                                      ? 'bg-emerald-600 text-white'
                                      : node.state === 'skipped_inhouse'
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
                                  {node.state === 'completed' ? (
                                    <Check className="w-3 h-3 stroke-[2.75]" />
                                  ) : node.state === 'blocked' ? (
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                  ) : node.state === 'active' ? (
                                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                  ) : node.state === 'warning' ? (
                                    <span className="w-2 h-2 rounded-full bg-white" />
                                  ) : node.state === 'skipped_inhouse' ? (
                                    <Check className="w-2.5 h-2.5" />
                                  ) : null}
                                </button>
                              </React.Fragment>
                            ))}
                          </div>
                          <div
                            className={`text-[10px] font-semibold truncate max-w-[235px] ${
                              isBlockedRow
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

                      {/* 4. PAPERWORK READINESS */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="space-y-0.5 text-[10px] leading-tight">
                          <div
                            className={
                              row.paperwork.ramsState === 'ok'
                                ? 'text-[#111827] dark:text-slate-200 font-medium'
                                : row.paperwork.ramsState === 'warn'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-[#6B7280] dark:text-slate-500'
                            }
                          >
                            {row.paperwork.ramsLabel}
                          </div>
                          <div
                            className={
                              row.paperwork.ptwState === 'bad'
                                ? 'text-rose-700 dark:text-rose-400 font-bold'
                                : row.paperwork.ptwState === 'warn'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : row.paperwork.ptwState === 'ok'
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-[#6B7280] dark:text-slate-500'
                            }
                          >
                            {row.paperwork.ptwLabel}
                          </div>
                          <div
                            className={
                              row.paperwork.certState === 'ok'
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : row.paperwork.certState === 'warn'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-[#6B7280] dark:text-slate-500'
                            }
                          >
                            {row.paperwork.certLabel}
                          </div>
                          <div
                            className={
                              row.paperwork.poState === 'ok'
                                ? 'text-[#111827] dark:text-slate-200 font-mono font-semibold'
                                : row.paperwork.poState === 'bad'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-[#6B7280] dark:text-slate-400 font-mono'
                            }
                          >
                            {row.paperwork.poLabel}
                          </div>
                        </div>
                      </td>

                      {/* 5. VALUE */}
                      <td className="px-3 py-3.5 text-right whitespace-nowrap">
                        {row.hasCommercialValue ? (
                          <span className="font-mono font-bold text-[#111827] dark:text-white tabular-nums">
                            {formatGbpWhole(row.valueGbp)}
                          </span>
                        ) : row.ownershipType === 'contractor' ? (
                          <span className="text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                            Pending PO
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#6B7280] dark:text-slate-400">
                            In-House
                          </span>
                        )}
                      </td>

                      {/* 6. SINGLE CONTEXT-AWARE NEXT ACTION */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => handleNextActionClick(row, e)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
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
                  Showing {visibleRows.length} of {filteredRows.length} jobs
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
};
