import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileBadge2,
  FileText,
  Layers,
  PhoneCall,
  Plus,
  Receipt,
  ShieldCheck,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  formatGbpCompact,
  type ConnectedWorkstreamSummary,
  type ConnectedWorkstreamThread,
} from '../../utils/connectedHubEngine';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { ExceptionDot } from '../shared/StatusHairline';
import { PaperworkCompletenessBadges } from '../shared/PaperworkCompletenessBadges';

export type WorkstreamFilterKey =
  | 'all'
  | 'missing_po'
  | 'missing_paperwork'
  | 'overdue_ppm'
  | 'ready_to_approve';

export interface ConnectedWorkstreamCanvasProps {
  summary: ConnectedWorkstreamSummary;
  activeFilter: WorkstreamFilterKey;
  onFilterChange: (next: WorkstreamFilterKey) => void;
  canViewCommercial: boolean;
  onNavigateEntity: (type: RelationalEntityType, id: string, label: string) => void;
  onOpenAsset360?: (assetId: string) => void;
  onCreatePoForThread?: (thread: ConnectedWorkstreamThread) => void;
  onReviewQuotesForThread?: (thread: ConnectedWorkstreamThread) => void;
  onOpenPaperworkGateForThread?: (thread: ConnectedWorkstreamThread) => void;
  onUploadPaperworkForThread?: (thread: ConnectedWorkstreamThread) => void;
  onResetFilters?: () => void;
}

const StageConnectorArrow: React.FC<{ active?: boolean }> = ({ active = true }) => (
  <div
    aria-hidden="true"
    className="hidden xl:flex items-center justify-center w-6 shrink-0 text-[#9CA3AF] dark:text-slate-600"
  >
    <div
      className={`h-[1px] flex-1 ${
        active ? 'bg-[#D1D5DB] dark:bg-slate-700' : 'bg-[#E5E7EB] dark:bg-slate-800 border-t border-dashed'
      }`}
    />
    <ArrowRight className="w-3.5 h-3.5 -ml-1 shrink-0" />
  </div>
);

export const ConnectedWorkstreamCanvas: React.FC<ConnectedWorkstreamCanvasProps> = ({
  summary,
  activeFilter,
  onFilterChange,
  canViewCommercial,
  onNavigateEntity,
  onOpenAsset360,
  onCreatePoForThread,
  onReviewQuotesForThread,
  onOpenPaperworkGateForThread,
  onUploadPaperworkForThread,
  onResetFilters,
}) => {
  const filterPills: Array<{
    key: WorkstreamFilterKey;
    label: string;
    count: number;
    tone: 'neutral' | 'amber' | 'rose' | 'emerald';
    hidden?: boolean;
  }> = [
    { key: 'all', label: 'All Threads', count: summary.counts.all, tone: 'neutral' },
    {
      key: 'missing_po',
      label: 'Missing PO',
      count: summary.counts.missingPo,
      tone: 'amber',
      hidden: !canViewCommercial,
    },
    {
      key: 'missing_paperwork',
      label: 'Missing Paperwork',
      count: summary.counts.missingPaperwork,
      tone: 'amber',
    },
    {
      key: 'overdue_ppm',
      label: 'Overdue PPM',
      count: summary.counts.overduePpm,
      tone: 'rose',
    },
    {
      key: 'ready_to_approve',
      label: 'Ready to Approve',
      count: summary.counts.readyToApprove,
      tone: 'emerald',
      hidden: !canViewCommercial,
    },
  ];

  return (
    <div id="connected-workstream-canvas" className="space-y-4">
      {/* Exception Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {filterPills
            .filter((p) => !p.hidden)
            .map((pill) => {
              const isSelected = activeFilter === pill.key;
              const badgeColor =
                pill.count === 0
                  ? 'bg-[#F3F4F6] text-[#6B7280] dark:bg-slate-800 dark:text-slate-400'
                  : pill.tone === 'rose'
                  ? 'bg-rose-600 text-white'
                  : pill.tone === 'amber'
                  ? 'bg-amber-500 text-white'
                  : pill.tone === 'emerald'
                  ? 'bg-emerald-600 text-white'
                  : isSelected
                  ? 'bg-white/20 text-white'
                  : 'bg-[#E5E7EB] text-[#111827] dark:bg-slate-700 dark:text-slate-200';
              return (
                <button
                  key={pill.key}
                  id={`workstream-filter-${pill.key}`}
                  type="button"
                  onClick={() => onFilterChange(pill.key)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827] dark:border-white'
                      : 'bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-800 hover:bg-[#F8F9FA] dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${badgeColor}`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
        </div>

        <p className="text-xs text-[#6B7280] dark:text-slate-400">
          Showing <strong className="text-[#111827] dark:text-white">{summary.threads.length}</strong>{' '}
          end-to-end operational thread{summary.threads.length === 1 ? '' : 's'} — click any node to inspect or fix dashed gaps in 1 click
        </p>
      </div>

      {/* 5-Stage Column Header Strip */}
      <div className="hidden xl:grid xl:grid-cols-[1fr_24px_1fr_24px_1fr_24px_1fr_24px_1fr] items-center px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5" />
          <span>1. Asset / Trigger</span>
        </div>
        <div />
        <div className="flex items-center gap-1.5">
          <Wrench className="w-3.5 h-3.5" />
          <span>2. Reactive / Callout / PPM</span>
        </div>
        <div />
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5" />
          <span>3. Contractor &amp; Quote</span>
        </div>
        <div />
        <div className="flex items-center gap-1.5">
          <Receipt className="w-3.5 h-3.5" />
          <span>4. Purchase Order</span>
        </div>
        <div />
        <div className="flex items-center gap-1.5">
          <FileBadge2 className="w-3.5 h-3.5" />
          <span>5. Paperwork &amp; Sign-Off</span>
        </div>
      </div>

      {/* Empty State */}
      {summary.threads.length === 0 ? (
        <div
          id="workstream-canvas-empty"
          className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-12 text-center space-y-2"
        >
          <Layers className="w-8 h-8 text-[#6B7280] mx-auto opacity-60" />
          <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
            No connected threads match this filter
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-slate-400 max-w-md mx-auto">
            All workflows in this scope are clear. Switch back to &ldquo;All Threads&rdquo; or pick another building to inspect active estates operations.
          </p>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111827] text-white hover:bg-black cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {summary.threads.slice(0, 25).map((thread) => {
            const workEntityType: RelationalEntityType = thread.callout
              ? 'callout'
              : thread.reactiveJob
              ? 'reactive'
              : thread.ppmRegime
              ? 'ppm'
              : thread.po
              ? 'po'
              : 'asset';
            const workEntityId =
              thread.callout?.id ||
              thread.reactiveJob?.id ||
              thread.ppmRegime?.id ||
              thread.po?.id ||
              thread.asset?.id ||
              thread.id;

            const isPaperworkAllGood =
              thread.completeness.rams.state === 'ok' &&
              thread.completeness.cert.state === 'ok';
            const certIsMissingOrExpired =
              thread.completeness.cert.state === 'missing' ||
              thread.completeness.cert.state === 'warning';

            return (
              <div
                key={thread.id}
                data-workstream-row={thread.id}
                className="rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 p-3 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                {/* Compact Row Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#E5E7EB]/70 dark:border-slate-800/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <ExceptionDot
                      status={
                        thread.isOverduePpm || thread.priority === 'Emergency'
                          ? 'critical'
                          : thread.completeness.hasMissingPo || thread.completeness.hasMissingPaperwork
                          ? 'warning'
                          : 'ok'
                      }
                      size="sm"
                    />
                    <span className="text-xs font-bold text-[#111827] dark:text-white truncate">
                      {thread.reference}
                    </span>
                    <span className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate">
                      {thread.building}
                      {thread.location ? ` · ${thread.location}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PaperworkCompletenessBadges
                      completeness={thread.completeness}
                      compact
                      onSlotClick={() => onOpenPaperworkGateForThread?.(thread)}
                    />
                    {onOpenPaperworkGateForThread && (
                      <button
                        type="button"
                        onClick={() => onOpenPaperworkGateForThread(thread)}
                        className="text-[11px] font-semibold text-[#111827] dark:text-slate-200 hover:underline px-2 py-0.5 rounded bg-[#F8F9FA] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 cursor-pointer"
                      >
                        Paperwork Gate
                      </button>
                    )}
                  </div>
                </div>

                {/* 5 Connected Horizontal Stage Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[1fr_24px_1fr_24px_1fr_24px_1fr_24px_1fr] items-stretch gap-2.5 xl:gap-0">
                  {/* STAGE 1: ASSET / TRIGGER */}
                  {thread.asset ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenAsset360
                          ? onOpenAsset360(thread.asset!.id)
                          : onNavigateEntity('asset', thread.asset!.id, thread.asset!.assetCode)
                      }
                      className="text-left rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA]/70 dark:bg-slate-950/60 hover:bg-white dark:hover:bg-slate-800/80 hover:border-slate-400 p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111827] dark:text-white truncate">
                            {thread.asset.parentGroupName || thread.asset.assetCode}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                            {thread.asset.assetDescription}
                          </p>
                        </div>
                        <Box className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                            thread.asset.sfg20Tier === 'Statutory'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                              : 'bg-white dark:bg-slate-900 text-[#6B7280] border-[#E5E7EB] dark:border-slate-700'
                          }`}
                        >
                          {thread.asset.sfg20Tier === 'Statutory' ? 'SFG20 Red' : thread.asset.assetSystem}
                        </span>
                        {thread.additionalAssets.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F3F4F6] dark:bg-slate-800 text-[#111827] dark:text-slate-200">
                            +{thread.additionalAssets.length} split
                          </span>
                        )}
                      </div>
                    </button>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA]/40 dark:bg-slate-950/30 p-3 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                        {thread.building}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">Site-level workstream</p>
                    </div>
                  )}

                  <StageConnectorArrow />

                  {/* STAGE 2: REACTIVE / CALLOUT / PPM */}
                  <button
                    type="button"
                    onClick={() => onNavigateEntity(workEntityType, workEntityId, thread.reference)}
                    className="text-left rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950/60 hover:border-slate-400 p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#111827] dark:text-white line-clamp-1">
                          {thread.title}
                        </p>
                        <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                          {thread.kind === 'callout'
                            ? 'Contractor Callout'
                            : thread.kind === 'reactive'
                            ? 'Reactive Breakdown'
                            : thread.kind === 'ppm'
                            ? 'Planned PPM Regime'
                            : 'Commercial Order'}
                        </p>
                      </div>
                      {thread.kind === 'ppm' ? (
                        <CalendarClock className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      ) : thread.kind === 'callout' ? (
                        <PhoneCall className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      ) : (
                        <Wrench className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          thread.isOverduePpm || thread.priority === 'Emergency'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                            : thread.isCompleted
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {thread.statusLabel}
                      </span>
                      <span className="text-[10px] font-medium text-[#6B7280]">{thread.priority}</span>
                    </div>
                  </button>

                  <StageConnectorArrow />

                  {/* STAGE 3: CONTRACTOR & QUOTE */}
                  {thread.contractor || thread.quotes.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (thread.quotes.length > 0 && onReviewQuotesForThread && canViewCommercial) {
                          onReviewQuotesForThread(thread);
                        } else if (thread.contractor) {
                          onNavigateEntity('contractor', thread.contractor.id, thread.contractor.companyName);
                        }
                      }}
                      className="text-left rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950/60 hover:border-slate-400 p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111827] dark:text-white truncate">
                            {thread.contractorName || 'Unassigned Supplier'}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate mt-0.5">
                            {canViewCommercial && thread.quotes.length > 0
                              ? thread.quotes.length > 1
                                ? `${thread.quotes.length} Bids Ready · Compare`
                                : `${thread.bestQuote?.quoteNumber} · ${formatGbpCompact(thread.bestQuote?.grossAmount)}`
                              : thread.contractor?.tradeCategory || 'Assigned Specialist'}
                          </p>
                        </div>
                        <ShieldCheck
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            thread.contractorContract?.computedStatus === 'Expired'
                              ? 'text-rose-600'
                              : thread.contractorContract?.computedStatus === 'Expiring Soon'
                              ? 'text-amber-500'
                              : 'text-emerald-600'
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#6B7280]">
                          <ExceptionDot
                            status={
                              thread.contractorContract?.computedStatus === 'Expired'
                                ? 'critical'
                                : thread.contractorContract?.computedStatus === 'Expiring Soon'
                                ? 'warning'
                                : 'ok'
                            }
                            size="xs"
                          />
                          {thread.contractorContract?.computedStatus || 'Active'}
                        </span>
                        {canViewCommercial && thread.quotes.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[10px] font-semibold text-[#111827] dark:text-slate-200">
                            {thread.quotes.length} Quote{thread.quotes.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    </button>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA]/50 dark:bg-slate-950/30 p-3 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                        {thread.contractorName || 'In-House Estates'}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">No external quote raised</p>
                    </div>
                  )}

                  <StageConnectorArrow active={Boolean(thread.po || !thread.missingPoAction)} />

                  {/* STAGE 4: PURCHASE ORDER */}
                  {!canViewCommercial ? (
                    <div className="rounded-lg border border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA]/60 dark:bg-slate-950/30 p-3 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-[#6B7280]">Commercial View</p>
                      <p className="text-[11px] text-[#6B7280]">Restricted by role</p>
                    </div>
                  ) : thread.po ? (
                    <button
                      type="button"
                      onClick={() => onNavigateEntity('po', thread.po!.id, thread.po!.poNumber)}
                      className="text-left rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-950/60 hover:border-slate-400 p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111827] dark:text-white truncate">
                            {thread.po.poNumber}
                          </p>
                          <p className="text-[11px] font-mono font-semibold text-[#111827] dark:text-slate-200 mt-0.5">
                            {formatGbpCompact(thread.po.grossAmount)}
                          </p>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold capitalize border shrink-0 ${
                            thread.completeness.inv.state === 'ok'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              : thread.completeness.inv.state === 'warning'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-[#F3F4F6] text-[#111827] border-[#E5E7EB] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {thread.completeness.inv.state === 'ok'
                            ? 'Matched'
                            : thread.po.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#6B7280] truncate">
                        {thread.po.costCodeLabel || thread.po.contractorName}
                      </p>
                    </button>
                  ) : thread.missingPoAction ? (
                    <button
                      type="button"
                      onClick={() =>
                        thread.missingPoAction === 'convert_quote' && onReviewQuotesForThread
                          ? onReviewQuotesForThread(thread)
                          : onCreatePoForThread?.(thread)
                      }
                      className="text-left rounded-lg border border-dashed border-amber-400 dark:border-amber-600/80 bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40 p-3 flex flex-col justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 dark:text-amber-300">
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        {thread.missingPoAction === 'convert_quote'
                          ? 'Convert Quote to PO'
                          : 'Raise Purchase Order'}
                      </span>
                      <span className="text-[11px] text-amber-800/85 dark:text-amber-200/80 line-clamp-1">
                        {thread.missingPoAction === 'convert_quote'
                          ? `Ready from ${thread.bestQuote?.quoteNumber || 'submitted bid'}`
                          : 'Link PO & cost code to track spend'}
                      </span>
                    </button>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA]/40 dark:bg-slate-950/30 p-3 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-[#6B7280]">In-House Costing</p>
                      <p className="text-[11px] text-[#6B7280]">No external PO needed</p>
                    </div>
                  )}

                  <StageConnectorArrow active={isPaperworkAllGood} />

                  {/* STAGE 5: PAPERWORK & SIGN-OFF */}
                  {isPaperworkAllGood ? (
                    <button
                      type="button"
                      onClick={() => onOpenPaperworkGateForThread?.(thread)}
                      className="text-left rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/25 hover:bg-emerald-50 p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                            {thread.completeness.cert.doc?.title || 'Cert & RAMS Verified'}
                          </p>
                          <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300/80 truncate mt-0.5">
                            RAMS · Cert on file
                          </p>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                        {thread.completeness.inv.state === 'ok'
                          ? '3-Way Matched & Ready'
                          : 'Compliance Paperwork Complete'}
                      </span>
                    </button>
                  ) : certIsMissingOrExpired || thread.completeness.rams.state === 'missing' ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPaperworkGateForThread
                          ? onOpenPaperworkGateForThread(thread)
                          : onUploadPaperworkForThread?.(thread)
                      }
                      className="text-left rounded-lg border border-dashed border-amber-400 dark:border-amber-600/80 bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40 p-3 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-amber-950 dark:text-amber-200 truncate">
                          {thread.completeness.cert.state === 'missing'
                            ? 'Awaiting Completion Cert'
                            : thread.completeness.cert.state === 'warning'
                            ? 'Cert Expiring Soon'
                            : 'Awaiting RAMS PDF'}
                        </p>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                        <Upload className="w-3 h-3" />
                        + Request / Upload PDF
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenPaperworkGateForThread?.(thread)}
                      className="text-left rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-[#F8F9FA] dark:bg-slate-950/50 hover:border-slate-400 p-3 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                          Paperwork ({thread.completeness.completedCount}/{thread.completeness.requiredCount})
                        </p>
                        <FileText className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate">
                        Inspect in Paperwork Gate
                      </p>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
