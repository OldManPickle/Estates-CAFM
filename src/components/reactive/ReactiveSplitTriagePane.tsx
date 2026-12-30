import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Lock,
  MessageSquare,
  PhoneCall,
  Play,
  Send,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type {
  CalloutRecord,
  ContractorQuote,
  ManagedTeamMember,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob, ReactiveJobUrgency } from '../../types/reactiveJob';
import type { RelationalEntityType } from '../../utils/relationalGraph';
import { evaluateTradeMatch } from '../../utils/universalTimeline';
import { sortReactiveTriageQueue } from '../../utils/uxSprintHelpers';
import { EntityChip } from '../shared/EntityChip';
import { LifecycleChain, type TraceabilityNode } from '../shared/LifecycleChain';
import { StatusHairline } from '../shared/StatusHairline';

export interface SplitTriageUnifiedItem {
  id: string;
  kind: 'in_house' | 'contractor';
  referenceNumber: string;
  stage: 'reported' | 'ongoing' | 'completed';
  urgency: ReactiveJobUrgency;
  category: string;
  description: string;
  site: string;
  location: string;
  assetId?: string;
  assetCode?: string;
  assetDescription?: string;
  assigneeName: string;
  assigneeSubtext?: string;
  isUnassigned: boolean;
  isPaused: boolean;
  pauseReason?: string;
  createdAt: string;
  createdAtMs: number;
  reactiveJob?: ReactiveBreakdownJob;
  callout?: CalloutRecord;
}

interface EngineerWorkloadOption {
  member: ManagedTeamMember;
  activeCount: number;
  capacityMax: number;
  loadPct: number;
}

interface ReactiveSplitTriagePaneProps {
  items: SplitTriageUnifiedItem[];
  engineerCards: EngineerWorkloadOption[];
  quotes: ContractorQuote[];
  purchaseOrders: PurchaseOrderRecord[];
  nowMs: number;
  canManageJobs: boolean;
  onAssignJob: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void>;
  onClaimAndStart: (job: ReactiveBreakdownJob) => Promise<void>;
  onStartJob: (job: ReactiveBreakdownJob) => Promise<void>;
  onCompleteJob: (job: ReactiveBreakdownJob, summary: string) => Promise<void>;
  onAddNote: (job: ReactiveBreakdownJob, text: string) => Promise<void>;
  onRequestContractorQuote?: (job: ReactiveBreakdownJob) => void;
  onEscalateToCallout?: (job: ReactiveBreakdownJob) => void;
  onOpenCalloutDetail?: (callout: CalloutRecord) => void;
  onOpenJobModal?: (job: ReactiveBreakdownJob) => void;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
}

function computeTriageSla(item: SplitTriageUnifiedItem, nowMs: number) {
  const triageTargetMin =
    item.urgency === 'Emergency' ? 15 : item.urgency === 'Urgent' ? 60 : 240;
  const fixTargetMin =
    item.urgency === 'Emergency' ? 240 : item.urgency === 'Urgent' ? 480 : 2880;
  const elapsedMin = Math.max(1, Math.floor((nowMs - (item.createdAtMs || nowMs)) / 60000));
  const triageDone = !item.isUnassigned || item.stage !== 'reported';
  const triagePct = triageDone ? 100 : Math.min(100, Math.round((elapsedMin / triageTargetMin) * 100));
  const triageBreached = !triageDone && elapsedMin > triageTargetMin;
  const fixDone = item.stage === 'completed';
  const fixPct = fixDone ? 100 : Math.min(100, Math.round((elapsedMin / fixTargetMin) * 100));
  const fixBreached = !fixDone && elapsedMin > fixTargetMin;

  const fmt = (targetMin: number, done: boolean) => {
    if (done) return 'Met';
    const diff = targetMin - elapsedMin;
    if (diff <= 0) {
      const over = Math.abs(diff);
      return over >= 60 ? `+${Math.round(over / 60)}h over` : `+${over}m over`;
    }
    return diff >= 60 ? `${Math.floor(diff / 60)}h ${diff % 60}m left` : `${diff}m left`;
  };

  return {
    triagePct,
    triageBreached,
    triageDone,
    triageLabel: fmt(triageTargetMin, triageDone),
    triageTotalLabel: triageTargetMin >= 60 ? `${Math.round(triageTargetMin / 60)}h SLA` : `${triageTargetMin}m SLA`,
    fixPct,
    fixBreached,
    fixDone,
    fixLabel: fmt(fixTargetMin, fixDone),
    fixTotalLabel: fixTargetMin >= 60 ? `${Math.round(fixTargetMin / 60)}h SLA` : `${fixTargetMin}m SLA`,
  };
}

export const ReactiveSplitTriagePane: React.FC<ReactiveSplitTriagePaneProps> = ({
  items,
  engineerCards,
  quotes,
  purchaseOrders,
  nowMs,
  canManageJobs,
  onAssignJob,
  onClaimAndStart,
  onStartJob,
  onCompleteJob,
  onAddNote,
  onRequestContractorQuote,
  onEscalateToCallout,
  onOpenCalloutDetail,
  onOpenJobModal,
  onNavigateEntity,
}) => {
  const sortedItems = useMemo(() => {
    const enriched = items.map((item) => {
      const sla = computeTriageSla(item, nowMs);
      return { ...item, isSlaBreached: sla.triageBreached || sla.fixBreached };
    });
    return sortReactiveTriageQueue(enriched);
  }, [items, nowMs]);

  const [selectedId, setSelectedId] = useState<string | null>(() => sortedItems[0]?.id || null);
  const [notesTab, setNotesTab] = useState<'internal' | 'client'>('internal');
  const [noteInput, setNoteInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  // Keep selectedId valid when filters change
  useEffect(() => {
    if (sortedItems.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !sortedItems.some((i) => i.id === selectedId)) {
      setSelectedId(sortedItems[0].id);
    }
  }, [sortedItems, selectedId]);

  // Keyboard ↑ / ↓ inbox-zero navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (sortedItems.length === 0) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        const idx = sortedItems.findIndex((i) => i.id === selectedId);
        const nextIdx = idx < 0 ? 0 : Math.min(sortedItems.length - 1, idx + 1);
        setSelectedId(sortedItems[nextIdx].id);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        const idx = sortedItems.findIndex((i) => i.id === selectedId);
        const prevIdx = idx <= 0 ? 0 : idx - 1;
        setSelectedId(sortedItems[prevIdx].id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [sortedItems, selectedId]);

  const selectedItem = useMemo(
    () => sortedItems.find((i) => i.id === selectedId) || sortedItems[0] || null,
    [sortedItems, selectedId]
  );

  if (sortedItems.length === 0 || !selectedItem) {
    return (
      <div
        id="reactive-split-triage-empty"
        className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl p-12 text-center"
      >
        <Inbox className="w-8 h-8 text-[#6B7280] mx-auto mb-3 opacity-60" />
        <h3 className="text-sm font-semibold text-[#111827] dark:text-white">
          Queue clear — zero items match your active filters
        </h3>
        <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
          Switch to &ldquo;Show All Jobs&rdquo; or clear search filters to review completed history.
        </p>
      </div>
    );
  }

  const sla = computeTriageSla(selectedItem, nowMs);
  const job = selectedItem.reactiveJob;
  const callout = selectedItem.callout;

  // Linked Quotes & POs for LifecycleChain
  const linkedQuotes = quotes.filter(
    (q) =>
      (job && q.reactiveJobId === job.id) ||
      (callout && q.calloutId === callout.id) ||
      (selectedItem.assetId && q.assetId === selectedItem.assetId)
  );
  const linkedPos = purchaseOrders.filter(
    (po) =>
      (job && po.reactiveJobId === job.id) ||
      (callout && po.calloutId === callout.id) ||
      (selectedItem.assetId && po.assetId === selectedItem.assetId)
  );

  const chainNodes: TraceabilityNode[] = [
    {
      slot: 'asset',
      title: 'Asset',
      entityType: 'asset',
      entityId: selectedItem.assetId,
      label: selectedItem.assetId ? selectedItem.assetCode || selectedItem.site : undefined,
      sublabel: selectedItem.site,
      statusDot: selectedItem.assetId ? 'ok' : undefined,
      missingLabel: 'No Asset',
    },
    {
      slot: 'work',
      title: 'Breakdown',
      entityType: selectedItem.kind === 'contractor' ? 'callout' : 'reactive',
      entityId: selectedItem.id,
      label: selectedItem.referenceNumber,
      sublabel: selectedItem.stage === 'completed' ? 'Completed' : selectedItem.isUnassigned ? 'Pending Triage' : 'Active',
      isCurrent: true,
      statusDot: sla.triageBreached || sla.fixBreached ? 'critical' : selectedItem.isUnassigned ? 'warning' : 'ok',
    },
    {
      slot: 'quotes',
      title: 'Quote',
      entityType: 'quote',
      entityId: linkedQuotes[0]?.id,
      label: linkedQuotes.length > 0 ? `${linkedQuotes.length} Quote${linkedQuotes.length === 1 ? '' : 's'}` : undefined,
      statusDot: linkedQuotes.length > 0 ? 'ok' : undefined,
      missingLabel: 'Request Quote',
      onLinkMissing:
        linkedQuotes.length === 0 && job && onRequestContractorQuote
          ? () => onRequestContractorQuote(job)
          : undefined,
    },
    {
      slot: 'po',
      title: 'PO',
      entityType: 'po',
      entityId: linkedPos[0]?.id,
      label: linkedPos[0] ? linkedPos[0].poNumber : undefined,
      statusDot: linkedPos.length > 0 ? 'ok' : undefined,
      missingLabel: 'Pending PO',
    },
  ];

  // Ranked engineers by trade match + lightest workload
  const rankedEngineers = [...engineerCards]
    .map((ec) => {
      const tradeLabel =
        ec.member.jobTitle ||
        (ec.member.tradeTags && ec.member.tradeTags.length > 0 ? ec.member.tradeTags.join(', ') : '');
      const status = evaluateTradeMatch(tradeLabel, selectedItem.category);
      const label =
        status === 'matched'
          ? 'Trade Match'
          : status === 'unknown'
          ? ec.member.tradeTags?.[0] || 'Multi-Skill'
          : ec.member.tradeTags?.[0] || 'Cross-Trade';
      return {
        ...ec,
        tradeMatch: { status, label },
      };
    })
    .sort((a, b) => {
      const rank = (m: 'matched' | 'mismatch' | 'unknown') =>
        m === 'matched' ? 0 : m === 'unknown' ? 1 : 2;
      return rank(a.tradeMatch.status) - rank(b.tradeMatch.status) || a.activeCount - b.activeCount;
    })
    .slice(0, 4);

  const visibleNotes = (job?.notes || []).filter((n) =>
    notesTab === 'internal' ? true : n.type !== 'note'
  );

  const handleSubmitNote = async () => {
    if (!job || !noteInput.trim()) return;
    setIsBusy(true);
    try {
      await onAddNote(job, noteInput.trim());
      setNoteInput('');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section
      id="reactive-split-triage-pane"
      aria-label="Split-pane reactive triage desk"
      className="bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]"
    >
      {/* Left 35% (4 cols): Scannable Exception Queue */}
      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E5E7EB] dark:border-slate-800 flex flex-col max-h-[720px]">
        <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between bg-[#F8F9FA] dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] dark:text-white">
              Triage Queue
            </h3>
            <span className="px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-mono font-semibold text-[#111827] dark:text-slate-200">
              {sortedItems.length}
            </span>
          </div>
          <span className="text-[11px] text-[#6B7280] hidden sm:inline">
            ↑ / ↓ to triage
          </span>
        </div>

        <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800 overflow-y-auto flex-1">
          {sortedItems.map((item) => {
            const isSelected = item.id === selectedItem.id;
            const rowSla = computeTriageSla(item, nowMs);
            const isCritical = rowSla.triageBreached || rowSla.fixBreached || item.urgency === 'Emergency';
            const isWarning = !isCritical && (item.isUnassigned || item.isPaused || item.urgency === 'Urgent');

            return (
              <button
                key={item.id}
                type="button"
                data-triage-row={item.referenceNumber}
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer relative ${
                  isSelected
                    ? 'bg-[#F8F9FA] dark:bg-slate-800/80'
                    : 'bg-white dark:bg-slate-900 hover:bg-[#F8F9FA]/70 dark:hover:bg-slate-800/40'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-0 bottom-0 w-1 ${
                      isCritical ? 'bg-red-600' : isWarning ? 'bg-amber-500' : 'bg-[#111827]'
                    }`}
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                      {item.referenceNumber} · {item.assetCode ? `${item.assetCode} ` : ''}
                      {item.description.slice(0, 42)}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-slate-400 mt-0.5 truncate">
                      {item.site} · {item.location}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-semibold shrink-0 ${
                      isCritical
                        ? 'text-red-600'
                        : isWarning
                        ? 'text-amber-700'
                        : 'text-[#6B7280]'
                    }`}
                  >
                    {item.stage === 'completed'
                      ? 'Done'
                      : item.isPaused
                      ? 'On Hold'
                      : rowSla.triageDone
                      ? rowSla.fixLabel
                      : rowSla.triageLabel}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded bg-[#F3F4F6] dark:bg-slate-800 text-[10px] font-medium text-[#111827] dark:text-slate-200">
                      {item.category}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        item.isUnassigned
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-[#F3F4F6] dark:bg-slate-800 text-[#6B7280]'
                      }`}
                    >
                      {item.isUnassigned ? 'Unassigned' : item.assigneeName}
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-[#6B7280]">{item.urgency}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right 65% (8 cols): Live 360° Inspector (No Modal Overlay) */}
      <div
        id="reactive-split-triage-inspector"
        className="lg:col-span-8 flex flex-col justify-between bg-white dark:bg-slate-900"
      >
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[650px]">
          {/* Top Lifecycle Chain Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-slate-800">
            <LifecycleChain
              nodes={chainNodes}
              onNavigate={onNavigateEntity}
            />
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide border ${
                selectedItem.stage === 'completed'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : selectedItem.isUnassigned
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-[#F8F9FA] text-[#111827] border-[#E5E7EB]'
              }`}
            >
              {selectedItem.stage === 'completed'
                ? 'Completed'
                : selectedItem.isUnassigned
                ? 'Pending Triage'
                : selectedItem.isPaused
                ? 'On Hold'
                : 'In Progress'}
            </span>
          </div>

          {/* Fault Headline + Description + Photo */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="min-w-0 space-y-2 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold tracking-tight text-[#111827] dark:text-white">
                  {selectedItem.assetCode ? `${selectedItem.assetCode} · ` : ''}
                  {selectedItem.site} — {selectedItem.location}
                </h2>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs text-[#6B7280]">
                <span>Ref {selectedItem.referenceNumber}</span>
                <span>·</span>
                <span>Category: {selectedItem.category}</span>
                {job?.reporterName && (
                  <>
                    <span>·</span>
                    <span>Reported by {job.reporterName}</span>
                  </>
                )}
              </div>
              <p className="text-sm text-[#111827] dark:text-slate-200 leading-relaxed pt-1">
                {selectedItem.description}
              </p>
              {selectedItem.assetId && selectedItem.assetCode && (
                <div className="pt-1">
                  <EntityChip
                    type="asset"
                    id={selectedItem.assetId}
                    label={`${selectedItem.assetCode}${selectedItem.assetDescription ? ` · ${selectedItem.assetDescription}` : ''}`}
                    onClick={
                      onNavigateEntity
                        ? () =>
                            onNavigateEntity(
                              'asset',
                              selectedItem.assetId!,
                              selectedItem.assetCode!
                            )
                        : undefined
                    }
                  />
                </div>
              )}
            </div>

            {job?.photoThumbnail && (
              <div className="shrink-0">
                <img
                  src={job.photoThumbnail}
                  alt="Attached site fault"
                  className="w-36 h-24 object-cover rounded-lg border border-[#E5E7EB]"
                />
              </div>
            )}
          </div>

          {/* Dual Slim 2px SLA Progress Hairlines */}
          <div
            id="split-triage-dual-sla-hairlines"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F9FA] dark:bg-slate-950/50 border border-[#E5E7EB] dark:border-slate-800"
          >
            <StatusHairline
              labelLeft="Triage SLA"
              valuePct={sla.triagePct}
              tone={
                sla.triageBreached
                  ? 'critical'
                  : sla.triagePct >= 75 && !sla.triageDone
                  ? 'warning'
                  : 'ok'
              }
              labelRight={`${sla.triageLabel} (${sla.triageTotalLabel})`}
              thickness="2px"
            />
            <StatusHairline
              labelLeft="Fix SLA"
              valuePct={sla.fixPct}
              tone={
                sla.fixBreached
                  ? 'critical'
                  : sla.fixPct >= 75 && !sla.fixDone
                  ? 'warning'
                  : 'ok'
              }
              labelRight={`${sla.fixLabel} (${sla.fixTotalLabel})`}
              thickness="2px"
            />
          </div>

          {/* 1-Click Assign Engineer Panel (Trade-Match + Live Capacity Bars) */}
          {job && job.status !== 'completed' && canManageJobs && rankedEngineers.length > 0 && (
            <div className="rounded-xl border border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#111827] dark:text-white">
                    1-Click Assign Engineer
                  </h4>
                  <p className="text-[11px] text-[#6B7280]">
                    Ranked by trade match for {selectedItem.category} and current shift load
                  </p>
                </div>
                {job.assignedEngineerName && (
                  <span className="text-[11px] font-medium text-[#6B7280]">
                    Current: <strong className="text-[#111827] dark:text-white">{job.assignedEngineerName}</strong>
                  </span>
                )}
              </div>
              <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
                {rankedEngineers.map((eng) => {
                  const isAssignedHere =
                    job.assignedEngineerId === eng.member.id ||
                    job.assignedEngineerName?.toLowerCase() === eng.member.name.toLowerCase();
                  return (
                    <div
                      key={eng.member.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-semibold text-[#111827] dark:text-white truncate">
                          {eng.member.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            eng.tradeMatch.status === 'matched'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-[#F3F4F6] text-[#6B7280]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              eng.tradeMatch.status === 'matched' ? 'bg-emerald-500' : 'bg-gray-400'
                            }`}
                          />
                          {eng.tradeMatch.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden sm:flex items-center gap-2 w-32">
                          <span className="text-[11px] font-mono text-[#6B7280] whitespace-nowrap">
                            {eng.activeCount}/{eng.capacityMax}
                          </span>
                          <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                eng.loadPct >= 80 ? 'bg-amber-500' : 'bg-[#6B7280]'
                              }`}
                              style={{ width: `${eng.loadPct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy || isAssignedHere}
                          onClick={async () => {
                            setIsBusy(true);
                            try {
                              await onAssignJob(job, {
                                id: eng.member.id,
                                username: eng.member.username,
                                name: eng.member.name,
                              });
                            } finally {
                              setIsBusy(false);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                            isAssignedHere
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-white dark:bg-slate-800 text-[#111827] dark:text-white border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F8F9FA]'
                          }`}
                        >
                          {isAssignedHere ? 'Assigned' : 'Assign'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Segmented Notes Toggle: Client-Visible Updates vs Internal Staff Notes */}
          {job && (
            <div className="space-y-3">
              <div className="flex items-center gap-4 border-b border-[#E5E7EB] dark:border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setNotesTab('client')}
                  className={`pb-2 font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    notesTab === 'client'
                      ? 'border-[#111827] text-[#111827] dark:border-white dark:text-white'
                      : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Client-Visible Updates</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNotesTab('internal')}
                  className={`pb-2 font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    notesTab === 'internal'
                      ? 'border-[#111827] text-[#111827] dark:border-white dark:text-white'
                      : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Internal Staff Notes (Redacted from Occupants)</span>
                </button>
              </div>

              {notesTab === 'internal' && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSubmitNote();
                    }}
                    placeholder="Add internal triage note or dispatch instructions..."
                    className="flex-1 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-[#111827] dark:text-white placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#111827]"
                  />
                  <button
                    type="button"
                    disabled={isBusy || !noteInput.trim()}
                    onClick={() => void handleSubmitNote()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-black disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Log</span>
                  </button>
                </div>
              )}

              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {visibleNotes.length === 0 ? (
                  <p className="text-xs text-[#6B7280] italic">
                    {notesTab === 'client'
                      ? 'No client-facing status milestones logged yet.'
                      : 'No internal notes recorded on this ticket yet.'}
                  </p>
                ) : (
                  visibleNotes.slice(-5).reverse().map((n) => (
                    <div
                      key={n.id}
                      className="text-xs text-[#111827] dark:text-slate-200 flex items-start gap-2 py-1"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#6B7280] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold">{n.authorName}:</span>{' '}
                        <span className="text-[#4B5563] dark:text-slate-300">{n.text}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Crisp Footer Action Bar */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {job && onOpenJobModal && (
              <button
                type="button"
                onClick={() => onOpenJobModal(job)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-medium text-[#111827] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#6B7280]" />
                <span>Full Drawer</span>
              </button>
            )}
            {callout && onOpenCalloutDetail && (
              <button
                type="button"
                onClick={() => onOpenCalloutDetail(callout)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Open Contractor Callout</span>
              </button>
            )}
          </div>

          {job && (
            <div className="flex items-center gap-2 flex-wrap">
              {onRequestContractorQuote && job.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => onRequestContractorQuote(job)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-medium text-[#111827] cursor-pointer"
                >
                  <span>Request Contractor Quote</span>
                </button>
              )}
              {onEscalateToCallout && job.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => onEscalateToCallout(job)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-medium text-[#111827] cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#6B7280]" />
                  <span>Escalate to Callout</span>
                </button>
              )}
              {job.status === 'reported' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setIsBusy(true);
                    try {
                      if (job.assignedEngineerName) await onStartJob(job);
                      else await onClaimAndStart(job);
                    } finally {
                      setIsBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{job.assignedEngineerName ? 'Start Job' : 'Assign & Start'}</span>
                </button>
              )}
              {job.status === 'ongoing' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setIsBusy(true);
                    try {
                      await onCompleteJob(job, 'Completed via Split Triage Desk.');
                    } finally {
                      setIsBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Complete Job</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
