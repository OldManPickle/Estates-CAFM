import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Receipt,
  Send,
  UserCheck,
} from 'lucide-react';
import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  ManagedTeamMember,
  PurchaseOrderRecord,
} from '../../types';
import type { ReactiveBreakdownJob } from '../../types/reactiveJob';
import {
  type ActionInboxSummary,
  type ActionTriageItem,
  type MorningTriageFilter,
  filterMorningTriageItems,
} from '../../utils/actionInboxEngine';

export interface MorningTriageQueueProps {
  summary: ActionInboxSummary;
  teamMembers?: ManagedTeamMember[];
  selectedBuilding?: string;
  canManageJobs?: boolean;
  canApprovePo?: boolean;
  onAssignReactiveJob?: (
    job: ReactiveBreakdownJob,
    engineer: { id?: string; username?: string; name: string } | null
  ) => Promise<void> | void;
  onOpenReactiveJob?: (job: ReactiveBreakdownJob) => void;
  onCompletePpm?: (asset: AssetItem, regime?: AssetPpmRegime) => void;
  onOpenAssetPassport?: (asset: AssetItem) => void;
  onApprovePo?: (po: PurchaseOrderRecord) => Promise<void> | void;
  onInspectPo?: (po: PurchaseOrderRecord) => void;
  onOpenContractorReviewQueue?: () => void;
  onSendRenewalLink?: (contractor: ContractorSupplier) => void;
  onOpenDocumentVault?: (doc?: ComplianceDocument) => void;
}

export const MorningTriageQueue: React.FC<MorningTriageQueueProps> = ({
  summary,
  teamMembers = [],
  selectedBuilding = 'ALL',
  canManageJobs = false,
  canApprovePo = false,
  onAssignReactiveJob,
  onOpenReactiveJob,
  onCompletePpm,
  onOpenAssetPassport,
  onApprovePo,
  onInspectPo,
  onOpenContractorReviewQueue,
  onSendRenewalLink,
  onOpenDocumentVault,
}) => {
  const [filter, setFilter] = useState<MorningTriageFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const [openAssignJobId, setOpenAssignJobId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (!openAssignJobId) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-assign-popover]')) {
        setOpenAssignJobId(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenAssignJobId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openAssignJobId]);

  const assignableEngineers = useMemo(
    () =>
      teamMembers.filter(
        (m) =>
          m.status !== 'disabled' &&
          (m.role === 'engineer' || m.role === 'manager' || m.role === 'company_admin')
      ),
    [teamMembers]
  );

  const filteredItems = useMemo(
    () => filterMorningTriageItems(summary.triageItems, filter),
    [summary.triageItems, filter]
  );

  const visibleRows = expanded ? filteredItems : filteredItems.slice(0, 6);

  const handleAssignInline = async (item: ActionTriageItem, member: ManagedTeamMember) => {
    if (!item.reactiveJob || !onAssignReactiveJob) return;
    setOpenAssignJobId(null);
    setBusyId(item.id);
    setNotice(null);
    try {
      await onAssignReactiveJob(item.reactiveJob, {
        id: member.id,
        username: member.username,
        name: member.name,
      });
      setNotice({
        tone: 'success',
        text: `${item.reactiveJob.referenceNumber} assigned to ${member.name}.`,
      });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to assign fault.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveInline = async (item: ActionTriageItem) => {
    if (!item.purchaseOrder || !onApprovePo) return;
    setBusyId(item.id);
    setNotice(null);
    try {
      await onApprovePo(item.purchaseOrder);
      setNotice({
        tone: 'success',
        text: `${item.purchaseOrder.poNumber} approved.`,
      });
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to approve purchase order.',
      });
    } finally {
      setBusyId(null);
    }
  };

  // Calm collapsed bar when zero urgent items exist
  if (summary.counts.triageAll === 0) {
    return (
      <section
        id="home-morning-triage"
        aria-label="Needs your action today"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#111827] dark:text-white">
              All caught up — zero urgent items pending
              {selectedBuilding !== 'ALL' ? ` in ${selectedBuilding}` : ''}
            </p>
            <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
              No unassigned urgent faults, overdue statutory PPMs, pending approvals, or expiring certs.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="home-morning-triage"
      aria-label="Needs your action today"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 shadow-2xs overflow-visible"
    >
      {/* Header + Filter Pills */}
      <div className="px-5 sm:px-6 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-[#111827] dark:text-white tracking-tight">
            Needs Your Action Today
            {selectedBuilding !== 'ALL' ? ` · ${selectedBuilding}` : ''}
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-slate-400">
            Clear urgent triage, PPM sign-offs, and approvals without switching modules
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: 'All', count: summary.counts.triageAll },
              { id: 'faults', label: 'Faults', count: summary.counts.faults },
              { id: 'ppms', label: 'PPMs', count: summary.counts.ppms },
              { id: 'approvals', label: 'Approvals', count: summary.counts.approvals },
              { id: 'compliance', label: 'Compliance', count: summary.counts.compliance },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                id={`morning-triage-filter-${pill.id}`}
                type="button"
                onClick={() => {
                  setFilter(pill.id);
                  setExpanded(false);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-white dark:bg-white dark:text-slate-900'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? 'text-white/80 dark:text-slate-600' : 'text-[#6B7280]'
                  }`}
                >
                  ({pill.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`px-5 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border-b ${
            notice.tone === 'success'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
              : 'bg-rose-50/90 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.tone === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Triage Rows */}
      {visibleRows.length === 0 ? (
        <div className="px-6 py-8 text-center text-xs text-[#6B7280]">
          No items waiting under this filter.
        </div>
      ) : (
        <div className="divide-y divide-[#E5E7EB] dark:divide-slate-800">
          {visibleRows.map((item) => {
            const isBusy = busyId === item.id;
            const dotTone =
              item.severity === 'critical'
                ? 'bg-rose-500'
                : item.severity === 'warning'
                ? 'bg-amber-500'
                : 'bg-slate-400';

            return (
              <div
                key={item.id}
                className="px-5 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F8F9FA] dark:hover:bg-slate-800/40 transition-colors"
              >
                {/* Left: Status dot + code chip + title/subtitle */}
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 sm:mt-0 ${dotTone}`} />
                  <button
                    type="button"
                    onClick={() => {
                      if (item.reactiveJob && onOpenReactiveJob) {
                        onOpenReactiveJob(item.reactiveJob);
                      } else if (item.asset && onOpenAssetPassport) {
                        onOpenAssetPassport(item.asset);
                      } else if (item.purchaseOrder && onInspectPo) {
                        onInspectPo(item.purchaseOrder);
                      } else if (item.submission && onOpenContractorReviewQueue) {
                        onOpenContractorReviewQueue();
                      } else if (item.document && onOpenDocumentVault) {
                        onOpenDocumentVault(item.document);
                      }
                    }}
                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F3F4F6] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-[11px] font-mono font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#E5E7EB] transition shrink-0 cursor-pointer"
                    title="Inspect record"
                  >
                    {item.codeChip}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      title={item.title}
                      className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-white truncate"
                    >
                      {item.title}
                    </p>
                    <p
                      title={item.subtitle}
                      className="text-[11px] text-[#6B7280] dark:text-slate-400 truncate"
                    >
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                {/* Right: Inline 1-Click Action Controls */}
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  {item.kind === 'unassigned_fault' && item.reactiveJob && (
                    <>
                      {canManageJobs && onAssignReactiveJob && assignableEngineers.length > 0 && (
                        <div className="relative" data-assign-popover="true">
                          <button
                            id={`triage-assign-btn-${item.reactiveJob.referenceNumber}`}
                            type="button"
                            disabled={isBusy}
                            aria-expanded={openAssignJobId === item.reactiveJob.id}
                            aria-haspopup="menu"
                            aria-label={`Assign engineer to ${item.reactiveJob.referenceNumber}`}
                            onClick={() =>
                              setOpenAssignJobId((prev) =>
                                prev === item.reactiveJob!.id ? null : item.reactiveJob!.id
                              )
                            }
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-[#F3F4F6] dark:hover:bg-slate-800 text-xs font-semibold text-[#111827] dark:text-slate-100 transition cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5 text-[#6B7280] dark:text-slate-400" />
                            <span>{isBusy ? 'Saving...' : 'Assign'}</span>
                            <ChevronDown className="w-3 h-3 text-[#6B7280]" />
                          </button>

                          {openAssignJobId === item.reactiveJob.id && (
                            <div
                              role="menu"
                              className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 shadow-xl py-1 z-50"
                            >
                              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 border-b border-[#E5E7EB] dark:border-slate-800">
                                Assign Engineer
                              </div>
                              <div className="max-h-52 overflow-y-auto py-0.5">
                                {assignableEngineers.map((eng) => {
                                  const isCurrent =
                                    item.reactiveJob?.assignedEngineerId === eng.id ||
                                    item.reactiveJob?.assignedEngineerName === eng.name;
                                  return (
                                    <button
                                      key={eng.id}
                                      type="button"
                                      role="menuitem"
                                      onClick={() => void handleAssignInline(item, eng)}
                                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                                        isCurrent
                                          ? 'bg-[#F3F4F6] dark:bg-slate-800 font-semibold text-[#111827] dark:text-white'
                                          : 'text-[#374151] dark:text-slate-200 hover:bg-[#F8F9FA] dark:hover:bg-slate-800'
                                      }`}
                                    >
                                      <span className="truncate">{eng.name}</span>
                                      {isCurrent && (
                                        <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                                          Current
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {onOpenReactiveJob && (
                        <button
                          type="button"
                          onClick={() => onOpenReactiveJob(item.reactiveJob!)}
                          className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] transition cursor-pointer"
                        >
                          Open
                        </button>
                      )}
                    </>
                  )}

                  {item.kind === 'overdue_ppm' && item.asset && onCompletePpm && (
                    <button
                      type="button"
                      onClick={() => onCompletePpm(item.asset!, item.ppmRegime)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>Sign Off PPM</span>
                    </button>
                  )}

                  {item.kind === 'pending_po' && item.purchaseOrder && (
                    <>
                      {onInspectPo && (
                        <button
                          type="button"
                          onClick={() => onInspectPo(item.purchaseOrder!)}
                          className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#111827] dark:text-slate-200 hover:bg-[#F3F4F6] transition cursor-pointer"
                        >
                          View
                        </button>
                      )}
                      {canApprovePo && onApprovePo && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApproveInline(item)}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#111827] hover:bg-black text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Approving...' : 'Approve'}</span>
                        </button>
                      )}
                    </>
                  )}

                  {item.kind === 'contractor_submission' && onOpenContractorReviewQueue && (
                    <button
                      type="button"
                      onClick={onOpenContractorReviewQueue}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] transition cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>Review &amp; File</span>
                    </button>
                  )}

                  {item.kind === 'expiring_insurance' && item.contractor && onSendRenewalLink && (
                    <button
                      type="button"
                      onClick={() => onSendRenewalLink(item.contractor!)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] transition cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Renewal Link</span>
                    </button>
                  )}

                  {item.kind === 'expiring_cert' && onOpenDocumentVault && (
                    <button
                      type="button"
                      onClick={() => onOpenDocumentVault(item.document)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E5E7EB] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] transition cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Vault</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expand / Collapse Footer */}
      {filteredItems.length > 6 && (
        <div className="px-5 sm:px-6 py-2.5 border-t border-[#E5E7EB] dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950/50 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show fewer items</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Show all {filteredItems.length} action items</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
};
